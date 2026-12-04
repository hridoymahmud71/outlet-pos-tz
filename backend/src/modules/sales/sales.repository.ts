import { Op, QueryTypes, Transaction, WhereOptions } from 'sequelize';
import { sequelize } from '../../config/database.config';
import { Product, Sale, SaleItem, User } from '../../models';
import { endOfBusinessDay, startOfBusinessDay } from '../../utils/date.utils';
import { containsPattern } from '../../utils/like.utils';
import { PageParams } from '../../utils/pagination.utils';

export interface SellableLine {
  product_id: number;
  slug: string;
  name: string;
  product_status: string;
  is_active: boolean;
  effective_price: string;
}

const withDetails = [
  { model: User, as: 'cashier', attributes: ['username', 'name'] },
  { model: User, as: 'voider', attributes: ['username', 'name'] },
  {
    model: SaleItem,
    as: 'items',
    include: [{ model: Product, as: 'product', attributes: ['slug', 'sku', 'name'] }],
  },
];

class SalesRepository {
  /** Assigned products of the outlet for the given slugs, in product id order (lock order). */
  loadLines(outletId: number, slugs: string[], transaction: Transaction) {
    return sequelize.query<SellableLine>(
      `SELECT p.id AS product_id, p.slug, p.name, p.status AS product_status,
              op.is_active, COALESCE(op.price_override, p.base_price) AS effective_price
         FROM outlet_products op
         JOIN products p ON p.id = op.product_id
        WHERE op.outlet_id = :outletId AND p.slug IN (:slugs)
        ORDER BY p.id`,
      { replacements: { outletId, slugs }, type: QueryTypes.SELECT, transaction }
    );
  }

  /**
   * Conditional decrement: succeeds only if enough stock is there at the moment of the
   * write. Returns the stock left and the low stock threshold, or null if refused.
   */
  async takeStock(
    outletId: number,
    productId: number,
    quantity: number,
    transaction: Transaction
  ) {
    const [rows] = await sequelize.query(
      `UPDATE outlet_inventory
          SET quantity = quantity - :quantity, updated_at = now()
        WHERE outlet_id = :outletId AND product_id = :productId AND quantity >= :quantity
        RETURNING quantity, low_stock_threshold`,
      { replacements: { outletId, productId, quantity }, transaction }
    );
    const found = (rows as { quantity: number; low_stock_threshold: number }[])[0];
    return found ?? null;
  }

  async availableStock(outletId: number, productId: number, transaction: Transaction) {
    const rows = await sequelize.query<{ quantity: number }>(
      `SELECT quantity FROM outlet_inventory WHERE outlet_id = :outletId AND product_id = :productId`,
      { replacements: { outletId, productId }, type: QueryTypes.SELECT, transaction }
    );
    return rows[0]?.quantity ?? 0;
  }

  async returnStock(
    outletId: number,
    productId: number,
    quantity: number,
    transaction: Transaction
  ) {
    await sequelize.query(
      `UPDATE outlet_inventory
          SET quantity = quantity + :quantity, updated_at = now()
        WHERE outlet_id = :outletId AND product_id = :productId`,
      { replacements: { outletId, productId, quantity }, transaction }
    );
  }

  /** Locks the outlet counter row until commit; a rollback gives the number back. */
  async nextReceiptNumber(outletId: number, transaction: Transaction) {
    const [rows] = await sequelize.query(
      `UPDATE outlet_receipt_counters
          SET last_number = last_number + 1, updated_at = now()
        WHERE outlet_id = :outletId
        RETURNING last_number`,
      { replacements: { outletId }, transaction }
    );
    return Number((rows as { last_number: string | number }[])[0].last_number);
  }

  async createSale(
    data: {
      outlet_id: number;
      receipt_no: number;
      receipt_code: string;
      total_amount: string;
      payment_method: string;
      idempotency_key: string;
      request_hash: string;
      created_by: number;
    },
    items: { product_id: number; quantity: number; unit_price: string; line_total: string }[],
    transaction: Transaction
  ) {
    const sale = await Sale.create(data as never, { transaction });
    await SaleItem.bulkCreate(
      items.map((item) => ({ ...item, sale_id: sale.id })) as never,
      { transaction }
    );
    return sale;
  }

  findByKey(outletId: number, idempotencyKey: string) {
    return Sale.findOne({
      where: { outlet_id: outletId, idempotency_key: idempotencyKey },
      include: withDetails,
    });
  }

  findByReceiptNo(outletId: number, receiptNo: number) {
    return Sale.findOne({
      where: { outlet_id: outletId, receipt_no: receiptNo },
      include: withDetails,
    });
  }

  list(
    outletId: number,
    filter: { status?: string; paymentMethod?: string; from?: string; to?: string; search?: string; timeZone?: string },
    { limit, offset }: PageParams
  ) {
    const where: WhereOptions = { outlet_id: outletId };
    if (filter.status) Object.assign(where, { status: filter.status });
    if (filter.paymentMethod) Object.assign(where, { payment_method: filter.paymentMethod });
    if (filter.search) {
      // A receipt code (or part of it), or a receipt number. % and _ in what was typed are literal.
      const matches: WhereOptions[] = [{ receipt_code: { [Op.iLike]: containsPattern(filter.search.trim()) } }];
      if (/^\d{1,9}$/.test(filter.search.trim())) matches.push({ receipt_no: Number(filter.search.trim()) });
      Object.assign(where, { [Op.or]: matches });
    }
    const range: Record<symbol, Date> = {};
    // Days are counted in the viewer's time zone when given, else in the business zone (BUSINESS_TZ),
    // so the day picked is the day the table shows.
    if (filter.from) range[Op.gte] = startOfBusinessDay(filter.from, filter.timeZone);
    if (filter.to) range[Op.lt] = endOfBusinessDay(filter.to, filter.timeZone);
    if (filter.from || filter.to) Object.assign(where, { created_at: range });
    return Sale.findAndCountAll({
      where,
      include: withDetails.slice(0, 2),
      order: [['receipt_no', 'DESC']],
      limit,
      offset,
    });
  }

  /** Flips COMPLETED to VOIDED once; returns the sale, or null if it was not COMPLETED. */
  async markVoided(
    outletId: number,
    receiptNo: number,
    userId: number,
    reason: string,
    transaction: Transaction
  ) {
    const [rows] = await sequelize.query(
      `UPDATE sales
          SET status = 'VOIDED', voided_at = now(), voided_by = :userId, void_reason = :reason
        WHERE outlet_id = :outletId AND receipt_no = :receiptNo AND status = 'COMPLETED'
        RETURNING id, receipt_code, total_amount, created_at`,
      { replacements: { outletId, receiptNo, userId, reason }, transaction }
    );
    const found = (
      rows as {
        id: string | number;
        receipt_code: string;
        total_amount: string;
        created_at: Date;
      }[]
    )[0];
    return found
      ? {
          id: Number(found.id),
          receipt_code: found.receipt_code,
          total_amount: found.total_amount,
          created_at: found.created_at,
        }
      : null;
  }

  itemsOf(saleId: number, transaction: Transaction) {
    return sequelize.query<{ product_id: number; slug: string; quantity: number }>(
      `SELECT si.product_id, p.slug, si.quantity
         FROM sale_items si JOIN products p ON p.id = si.product_id
        WHERE si.sale_id = :saleId ORDER BY si.product_id`,
      { replacements: { saleId }, type: QueryTypes.SELECT, transaction }
    );
  }
}

export const salesRepository = new SalesRepository();
