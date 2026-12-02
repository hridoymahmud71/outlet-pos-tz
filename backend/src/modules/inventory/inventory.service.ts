import createError from 'http-errors';
import { OUTLET_STATUS, PRODUCT_STATUS } from '../../constants/status.constant';
import { Outlet } from '../../models';
import { buildPaginationMeta, toPageParams } from '../../utils/pagination.utils';
import { productsService } from '../products/products.service';
import { inventoryRepository, StockRow } from './inventory.repository';
import { AdjustStockInput, ListInventoryQuery } from './inventory.validation';

export const toStockView = (row: StockRow) => ({
  product_slug: row.slug,
  sku: row.sku,
  name: row.name,
  category: row.category,
  product_status: row.product_status,
  quantity: row.quantity,
  low_stock_threshold: row.low_stock_threshold,
  low_stock: row.quantity <= row.low_stock_threshold,
  updated_at: row.updated_at,
});

class InventoryService {
  async list(outlet: Outlet, query: ListInventoryQuery) {
    const page = toPageParams(query);
    const { rows, count } = await inventoryRepository.list(
      outlet.id,
      {
        search: query.search,
        lowStock: query.low_stock ? query.low_stock === 'yes' : undefined,
      },
      page
    );
    return { items: rows.map(toStockView), meta: buildPaginationMeta(count, page) };
  }

  /**
   * Relative stock change. Stock can never go below 0 and a discontinued product is
   * never restocked (it only sells off what is left).
   */
  async adjust(outlet: Outlet, productSlug: string, input: AdjustStockInput) {
    if (outlet.status === OUTLET_STATUS.CLOSED) {
      throw createError(409, 'This outlet is closed');
    }
    const product = await productsService.getBySlugOrFail(productSlug);
    const change = input.change ?? 0;
    if (change > 0 && product.status === PRODUCT_STATUS.DISCONTINUED) {
      throw createError(409, 'A discontinued product cannot be restocked');
    }

    const applied = await inventoryRepository.applyChange(
      outlet.id,
      product.id,
      change,
      input.low_stock_threshold ?? null
    );
    const stock = await inventoryRepository.findOne(outlet.id, product.id);
    if (!stock) throw createError(404, 'This product is not assigned to the outlet');
    if (!applied) {
      throw createError(
        409,
        `Not enough stock: ${stock.quantity} available, change would leave ${stock.quantity + change}`
      );
    }
    return toStockView(stock);
  }
}

export const inventoryService = new InventoryService();
