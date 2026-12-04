import { createHash } from 'crypto';
import createError from 'http-errors';
import { UniqueConstraintError } from 'sequelize';
import { OUTLET_STATUS, PRODUCT_STATUS } from '../../constants/status.constant';
import { withTransaction } from '../../db/transaction';
import { eventBus } from '../../events/eventBus';
import { EVENT } from '../../events/eventTypes';
import { Outlet, Sale } from '../../models';
import { fromCents, toCents } from '../../utils/money.utils';
import { buildPaginationMeta, toPageParams } from '../../utils/pagination.utils';
import { salesRepository } from './sales.repository';
import { CreateSaleInput, ListSalesQuery, VoidSaleInput } from './sales.validation';

const IDEMPOTENCY_CONSTRAINT = 'uq_sales_outlet_idempotency_key';
const SELLABLE_STATUSES: string[] = [PRODUCT_STATUS.ACTIVE, PRODUCT_STATUS.DISCONTINUED];

export interface Cashier {
  id: number;
}

type SaleWithDetails = Sale & {
  cashier?: { username: string; name: string };
  voider?: { username: string; name: string } | null;
  items?: {
    quantity: number;
    unit_price: string;
    line_total: string;
    product?: { slug: string; sku: string; name: string };
  }[];
};

const money = (value: string) => fromCents(toCents(value));

export const toSaleView = (sale: SaleWithDetails) => ({
  receipt_no: sale.receipt_no,
  receipt_code: sale.receipt_code,
  status: sale.status,
  payment_method: sale.payment_method,
  total_amount: money(sale.total_amount),
  created_at: sale.created_at,
  cashier: sale.cashier
    ? { username: sale.cashier.username, name: sale.cashier.name }
    : null,
  voided_at: sale.voided_at,
  voided_by: sale.voider
    ? { username: sale.voider.username, name: sale.voider.name }
    : null,
  void_reason: sale.void_reason,
  ...(sale.items
    ? {
        items: sale.items
          .map((item) => ({
            product_slug: item.product?.slug,
            sku: item.product?.sku,
            name: item.product?.name,
            quantity: item.quantity,
            unit_price: money(item.unit_price),
            line_total: money(item.line_total),
          }))
          .sort((a, b) => String(a.name).localeCompare(String(b.name))),
      }
    : {}),
});

/** Same product twice on a till becomes one line. */
const mergeLines = (items: CreateSaleInput['items']) => {
  const merged = new Map<string, number>();
  for (const item of items) {
    merged.set(item.product_slug, (merged.get(item.product_slug) ?? 0) + item.quantity);
  }
  return merged;
};

const hashRequest = (paymentMethod: string, lines: Map<string, number>) =>
  createHash('sha256')
    .update(
      JSON.stringify({
        payment_method: paymentMethod,
        items: [...lines.entries()].sort(([a], [b]) => a.localeCompare(b)),
      })
    )
    .digest('hex');

class SalesService {
  /**
   * Checkout. One transaction: price the lines, take the stock, take the next receipt
   * number (last, so the counter lock is held as briefly as possible), save the sale.
   * Any failure rolls everything back, including the receipt number.
   */
  async create(
    outlet: Outlet,
    cashier: Cashier,
    idempotencyKey: string,
    input: CreateSaleInput
  ) {
    if (outlet.status !== OUTLET_STATUS.ACTIVE) {
      throw createError(409, 'This outlet is not open for sales');
    }
    const lines = mergeLines(input.items);
    const requestHash = hashRequest(input.payment_method, lines);

    const replay = await this.replay(outlet.id, idempotencyKey, requestHash);
    if (replay) return { sale: replay, replayed: true };

    try {
      const receiptNo = await withTransaction(async (transaction) => {
        const found = await salesRepository.loadLines(
          outlet.id,
          [...lines.keys()],
          transaction
        );
        const bySlug = new Map(found.map((line) => [line.slug, line]));
        const unavailable = [...lines.keys()].filter((slug) => {
          const line = bySlug.get(slug);
          return (
            !line || !line.is_active || !SELLABLE_STATUSES.includes(line.product_status)
          );
        });
        if (unavailable.length) {
          throw createError(422, 'Some products cannot be sold at this outlet', {
            errors: unavailable.map((slug) => `${slug}: not available at this outlet`),
          });
        }

        let totalCents = 0;
        const items = found.map((line) => {
          const quantity = lines.get(line.slug)!;
          const unitCents = toCents(line.effective_price);
          totalCents += unitCents * quantity;
          return {
            product_id: line.product_id,
            quantity,
            unit_price: fromCents(unitCents),
            line_total: fromCents(unitCents * quantity),
            slug: line.slug,
            name: line.name,
          };
        });

        // found is ordered by product id: the same lock order for every sale.
        const stockAfter = new Map<string, { quantity: number; threshold: number }>();
        for (const item of items) {
          const taken = await salesRepository.takeStock(
            outlet.id,
            item.product_id,
            item.quantity,
            transaction
          );
          if (!taken) {
            const available = await salesRepository.availableStock(
              outlet.id,
              item.product_id,
              transaction
            );
            throw createError(409, 'Not enough stock', {
              errors: [
                `${item.name}: requested ${item.quantity}, available ${available}`,
              ],
            });
          }
          stockAfter.set(item.slug, {
            quantity: taken.quantity,
            threshold: taken.low_stock_threshold,
          });
        }

        const number = await salesRepository.nextReceiptNumber(outlet.id, transaction);
        const sale = await salesRepository.createSale(
          {
            outlet_id: outlet.id,
            receipt_no: number,
            receipt_code: `${outlet.code}-${String(number).padStart(6, '0')}`,
            total_amount: fromCents(totalCents),
            payment_method: input.payment_method,
            idempotency_key: idempotencyKey,
            request_hash: requestHash,
            created_by: cashier.id,
          },
          items.map(({ slug: _slug, ...item }) => item),
          transaction
        );
        // Announced only if the whole transaction commits.
        eventBus.publishAfterCommit(transaction, {
          type: EVENT.SALE_COMPLETED,
          actorUserId: cashier.id,
          outletId: outlet.id,
          entityType: 'sale',
          entityId: `${outlet.code}-${String(number).padStart(6, '0')}`,
          payload: {
            receipt_no: number,
            total_amount: fromCents(totalCents),
            payment_method: input.payment_method,
            sold_at: sale.created_at.toISOString(),
            items: items.map((item) => ({
              product_slug: item.slug,
              quantity: item.quantity,
              unit_price: item.unit_price,
              stock_after: stockAfter.get(item.slug)!.quantity,
              low_stock_threshold: stockAfter.get(item.slug)!.threshold,
            })),
          },
        });
        return number;
      });
      return { sale: await this.getByReceiptNo(outlet, receiptNo), replayed: false };
    } catch (error) {
      // Two requests with the same key raced: the loser rolled back, answer with the winner.
      if (
        error instanceof UniqueConstraintError &&
        (error.parent as { constraint?: string } | undefined)?.constraint ===
          IDEMPOTENCY_CONSTRAINT
      ) {
        const raced = await this.replay(outlet.id, idempotencyKey, requestHash);
        if (raced) return { sale: raced, replayed: true };
      }
      throw error;
    }
  }

  private async replay(outletId: number, key: string, requestHash: string) {
    const existing = await salesRepository.findByKey(outletId, key);
    if (!existing) return null;
    if (existing.request_hash !== requestHash) {
      throw createError(409, 'This Idempotency-Key was already used for a different sale');
    }
    return toSaleView(existing as SaleWithDetails);
  }

  async getByReceiptNo(outlet: Outlet, receiptNo: number) {
    const sale = await salesRepository.findByReceiptNo(outlet.id, receiptNo);
    if (!sale) throw createError(404, 'Sale not found');
    return toSaleView(sale as SaleWithDetails);
  }

  async list(outlet: Outlet, query: ListSalesQuery) {
    const page = toPageParams(query);
    const { rows, count } = await salesRepository.list(
      outlet.id,
      {
        status: query.status,
        paymentMethod: query.payment_method,
        from: query.from,
        to: query.to,
        search: query.search,
        timeZone: query.tz || undefined,
      },
      page
    );
    return {
      items: rows.map((sale) => toSaleView(sale as SaleWithDetails)),
      meta: buildPaginationMeta(count, page),
    };
  }

  /** Cancels a completed sale: stock goes back, the receipt number stays used. */
  async void(outlet: Outlet, voider: Cashier, receiptNo: number, input: VoidSaleInput) {
    if (outlet.status !== OUTLET_STATUS.ACTIVE) {
      throw createError(409, 'This outlet is not open for sales');
    }
    const voided = await withTransaction(async (transaction) => {
      const sale = await salesRepository.markVoided(
        outlet.id,
        receiptNo,
        voider.id,
        input.reason,
        transaction
      );
      if (sale === null) return false;
      // Sorted by product id, the same lock order as a sale.
      const items = await salesRepository.itemsOf(sale.id, transaction);
      for (const item of items) {
        await salesRepository.returnStock(
          outlet.id,
          item.product_id,
          item.quantity,
          transaction
        );
      }
      eventBus.publishAfterCommit(transaction, {
        type: EVENT.SALE_VOIDED,
        actorUserId: voider.id,
        outletId: outlet.id,
        entityType: 'sale',
        entityId: sale.receipt_code,
        payload: {
          receipt_no: receiptNo,
          total_amount: fromCents(toCents(sale.total_amount)),
          reason: input.reason,
          sold_at: new Date(sale.created_at).toISOString(),
          items: items.map((item) => ({
            product_slug: item.slug,
            quantity: item.quantity,
          })),
        },
      });
      return true;
    });
    if (!voided) {
      const sale = await salesRepository.findByReceiptNo(outlet.id, receiptNo);
      if (!sale) throw createError(404, 'Sale not found');
      throw createError(409, `This sale is already ${sale.status}`);
    }
    return this.getByReceiptNo(outlet, receiptNo);
  }
}

export const salesService = new SalesService();
