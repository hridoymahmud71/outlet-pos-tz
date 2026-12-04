import { QueryTypes } from 'sequelize';
import { sequelize } from '../../config/database.config';
import { containsPattern } from '../../utils/like.utils';
import { PageParams } from '../../utils/pagination.utils';

export interface StockRow {
  slug: string;
  sku: string;
  name: string;
  category: string;
  product_status: string;
  quantity: number;
  low_stock_threshold: number;
  updated_at: Date;
}

const SELECT = `
  SELECT p.slug, p.sku, p.name, p.category, p.status AS product_status,
         i.quantity, i.low_stock_threshold, i.updated_at`;

const FROM = `
  FROM outlet_inventory i
  JOIN products p ON p.id = i.product_id`;

class InventoryRepository {
  async list(
    outletId: number,
    filter: { search?: string; lowStock?: boolean },
    { limit, offset }: PageParams
  ) {
    const parts = ['i.outlet_id = :outletId'];
    if (filter.search) {
      parts.push('(p.name ILIKE :like OR p.sku ILIKE :like OR p.barcode ILIKE :like)');
    }
    if (filter.lowStock === true) parts.push('i.quantity <= i.low_stock_threshold');
    if (filter.lowStock === false) parts.push('i.quantity > i.low_stock_threshold');
    const where = ` WHERE ${parts.join(' AND ')}`;
    const replacements = {
      outletId,
      like: filter.search ? containsPattern(filter.search) : undefined,
    };
    const [rows, count] = await Promise.all([
      sequelize.query<StockRow>(
        // The id breaks ties between equal names, so paging never repeats or skips a product.
        `${SELECT}${FROM}${where} ORDER BY p.name ASC, p.id ASC LIMIT :limit OFFSET :offset`,
        { replacements: { ...replacements, limit, offset }, type: QueryTypes.SELECT }
      ),
      sequelize.query<{ total: string }>(`SELECT COUNT(*) AS total${FROM}${where}`, {
        replacements,
        type: QueryTypes.SELECT,
      }),
    ]);
    return { rows, count: Number(count[0].total) };
  }

  async findOne(outletId: number, productId: number) {
    const rows = await sequelize.query<StockRow>(
      `${SELECT}${FROM} WHERE i.outlet_id = :outletId AND i.product_id = :productId`,
      { replacements: { outletId, productId }, type: QueryTypes.SELECT }
    );
    return rows[0] ?? null;
  }

  /**
   * One atomic statement: the new quantity is computed by the database from the committed
   * row, and the WHERE refuses a result below 0. Returns false when nothing was updated
   * (no stock row, or not enough stock).
   */
  async applyChange(
    outletId: number,
    productId: number,
    change: number,
    lowStockThreshold: number | null
  ) {
    const [rows] = await sequelize.query(
      `UPDATE outlet_inventory
          SET quantity = quantity + :change,
              low_stock_threshold = COALESCE(:threshold, low_stock_threshold),
              updated_at = now()
        WHERE outlet_id = :outletId AND product_id = :productId
          AND quantity + :change >= 0
        RETURNING quantity`,
      {
        replacements: { outletId, productId, change, threshold: lowStockThreshold },
      }
    );
    return (rows as unknown[]).length > 0;
  }
}

export const inventoryRepository = new InventoryRepository();
