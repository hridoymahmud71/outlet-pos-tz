import { QueryTypes, Transaction } from 'sequelize';
import { sequelize } from '../../config/database.config';
import { OutletInventory, OutletProduct } from '../../models';
import { PageParams } from '../../utils/pagination.utils';
import { containsPattern, escapeLike } from '../../utils/like.utils';

/** One outlet product joined with its product and stock. Money columns arrive as strings. */
export interface OutletProductRow {
  slug: string;
  sku: string;
  barcode: string | null;
  name: string;
  category: string;
  description: string | null;
  product_status: string;
  base_price: string;
  price_override: string | null;
  effective_price: string;
  is_active: boolean;
  quantity: number;
  low_stock_threshold: number;
  assigned_at: Date;
}

const SELECT = `
  SELECT p.slug, p.sku, p.barcode, p.name, p.category, p.description,
         p.status AS product_status, p.base_price, op.price_override,
         COALESCE(op.price_override, p.base_price) AS effective_price,
         op.is_active, i.quantity, i.low_stock_threshold, op.assigned_at
  FROM outlet_products op
  JOIN products p ON p.id = op.product_id
  JOIN outlet_inventory i ON i.outlet_id = op.outlet_id AND i.product_id = op.product_id`;

const FROM = `
  FROM outlet_products op
  JOIN products p ON p.id = op.product_id
  JOIN outlet_inventory i ON i.outlet_id = op.outlet_id AND i.product_id = op.product_id`;

/**
 * Sellable = assigned and switched on for the outlet, and the product is ACTIVE,
 * or DISCONTINUED but still has stock to clear.
 */
const SELLABLE = `op.is_active
  AND (p.status = 'ACTIVE' OR (p.status = 'DISCONTINUED' AND i.quantity > 0))`;

const searchClause = (search?: string, category?: string) => {
  const parts: string[] = [];
  if (search) {
    parts.push(
      '(p.name ILIKE :like OR p.sku ILIKE :like OR p.barcode ILIKE :like)'
    );
  }
  if (category) parts.push('p.category ILIKE :category');
  return parts.length ? ` AND ${parts.join(' AND ')}` : '';
};

class OutletProductsRepository {
  findAssignment(outletId: number, productId: number, transaction?: Transaction) {
    return OutletProduct.findOne({
      where: { outlet_id: outletId, product_id: productId },
      transaction,
    });
  }

  async upsertAssignment(
    outletId: number,
    productId: number,
    data: { price_override: string | null; is_active: boolean },
    transaction: Transaction
  ) {
    const existing = await this.findAssignment(outletId, productId, transaction);
    if (existing) {
      await existing.update(data, { transaction });
      return false;
    }
    await OutletProduct.create(
      { outlet_id: outletId, product_id: productId, ...data },
      { transaction }
    );
    // A stock row (quantity 0) always exists for an assigned product.
    await OutletInventory.findOrCreate({
      where: { outlet_id: outletId, product_id: productId },
      defaults: { outlet_id: outletId, product_id: productId },
      transaction,
    });
    return true;
  }

  private params(outletId: number, search?: string, category?: string) {
    return {
      outletId,
      like: search ? containsPattern(search) : undefined,
      // ILIKE without wildcards is a case-insensitive exact match, so a category of "%" must not match all.
      category: category ? escapeLike(category) : undefined,
    };
  }

  async findOne(outletId: number, productId: number) {
    const rows = await sequelize.query<OutletProductRow>(
      `${SELECT} WHERE op.outlet_id = :outletId AND op.product_id = :productId`,
      { replacements: { outletId, productId }, type: QueryTypes.SELECT }
    );
    return rows[0] ?? null;
  }

  async listCatalog(
    outletId: number,
    filter: { search?: string; category?: string },
    { limit, offset }: PageParams
  ) {
    const where = ` WHERE op.outlet_id = :outletId AND ${SELLABLE}${searchClause(
      filter.search,
      filter.category
    )}`;
    const replacements = this.params(outletId, filter.search, filter.category);
    const [rows, count] = await Promise.all([
      sequelize.query<OutletProductRow>(
        // The id breaks ties between equal names, so paging never repeats or skips a product.
        `${SELECT}${where} ORDER BY p.name ASC, p.id ASC LIMIT :limit OFFSET :offset`,
        { replacements: { ...replacements, limit, offset }, type: QueryTypes.SELECT }
      ),
      sequelize.query<{ total: string }>(
        `SELECT COUNT(*) AS total ${FROM}${where}`,
        { replacements, type: QueryTypes.SELECT }
      ),
    ]);
    return { rows, count: Number(count[0].total) };
  }

  /** The categories of what the outlet can sell right now, A to Z: the till category tabs. */
  async catalogCategories(outletId: number) {
    const rows = await sequelize.query<{ category: string }>(
      `SELECT DISTINCT p.category ${FROM} WHERE op.outlet_id = :outletId AND ${SELLABLE} ORDER BY p.category ASC`,
      { replacements: { outletId }, type: QueryTypes.SELECT }
    );
    return rows.map((row) => row.category);
  }

  /** Every assignment of the outlet whatever its status, for HQ to manage. */
  async listAssignments(
    outletId: number,
    filter: { search?: string },
    { limit, offset }: PageParams
  ) {
    const where = ` WHERE op.outlet_id = :outletId${searchClause(filter.search)}`;
    const replacements = this.params(outletId, filter.search);
    const [rows, count] = await Promise.all([
      sequelize.query<OutletProductRow>(
        // The id breaks ties between equal names, so paging never repeats or skips a product.
        `${SELECT}${where} ORDER BY p.name ASC, p.id ASC LIMIT :limit OFFSET :offset`,
        { replacements: { ...replacements, limit, offset }, type: QueryTypes.SELECT }
      ),
      sequelize.query<{ total: string }>(
        `SELECT COUNT(*) AS total ${FROM}${where}`,
        { replacements, type: QueryTypes.SELECT }
      ),
    ]);
    return { rows, count: Number(count[0].total) };
  }
}

export const outletProductsRepository = new OutletProductsRepository();
