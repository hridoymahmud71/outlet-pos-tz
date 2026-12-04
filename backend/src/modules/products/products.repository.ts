import { col, fn, Op, Transaction, WhereOptions } from 'sequelize';
import { Product } from '../../models';
import { PageParams } from '../../utils/pagination.utils';
import { containsPattern, escapeLike } from '../../utils/like.utils';

export interface ProductListFilter {
  search?: string;
  category?: string;
  /** Empty = every status. */
  statuses: string[];
}

class ProductsRepository {
  findBySlug(slug: string, transaction?: Transaction) {
    return Product.findOne({ where: { slug }, transaction });
  }

  slugExists(slug: string) {
    return Product.count({ where: { slug } }).then((n) => n > 0);
  }

  skuExists(sku: string) {
    return Product.count({ where: { sku } }).then((n) => n > 0);
  }

  /** True when another product (not `exceptId`) already uses the barcode. */
  barcodeTaken(barcode: string, exceptId?: number) {
    const where: WhereOptions = { barcode };
    if (exceptId) Object.assign(where, { id: { [Op.ne]: exceptId } });
    return Product.count({ where }).then((n) => n > 0);
  }

  list(filter: ProductListFilter, { limit, offset }: PageParams) {
    const where: WhereOptions = {};
    if (filter.statuses.length) Object.assign(where, { status: filter.statuses });
    if (filter.category) {
      Object.assign(where, { category: { [Op.iLike]: escapeLike(filter.category) } });
    }
    if (filter.search) {
      const like = { [Op.iLike]: containsPattern(filter.search) };
      Object.assign(where, {
        [Op.or]: [{ name: like }, { sku: like }, { barcode: like }, { slug: like }],
      });
    }
    return Product.findAndCountAll({
      where,
      order: [['name', 'ASC']],
      limit,
      offset,
    });
  }

  async distinctCategories() {
    const rows = await Product.findAll({
      attributes: [[fn('DISTINCT', col('category')), 'category']],
      order: [['category', 'ASC']],
      raw: true,
    });
    return rows.map((row) => (row as unknown as { category: string }).category);
  }

  create(data: Record<string, unknown>) {
    return Product.create(data as never);
  }

  update(productId: number, data: Record<string, unknown>) {
    return Product.update(data, { where: { id: productId } });
  }

  updateStatus(productId: number, status: string) {
    return Product.update(
      { status, status_changed_at: new Date() } as never,
      { where: { id: productId } }
    );
  }
}

export const productsRepository = new ProductsRepository();
