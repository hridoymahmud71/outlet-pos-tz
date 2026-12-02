import createError from 'http-errors';
import { OUTLET_STATUS, PRODUCT_STATUS } from '../../constants/status.constant';
import { withTransaction } from '../../db/transaction';
import { Outlet } from '../../models';
import { buildPaginationMeta, toPageParams } from '../../utils/pagination.utils';
import { fromCents, toCents } from '../../utils/money.utils';
import { productsService } from '../products/products.service';
import {
  OutletProductRow,
  outletProductsRepository,
} from './outletProducts.repository';
import {
  AssignProductInput,
  ListAssignmentsQuery,
  ListCatalogQuery,
} from './outletProducts.validation';

const money = (value: string) => fromCents(toCents(value));

export const toOutletProductView = (row: OutletProductRow) => ({
  product_slug: row.slug,
  sku: row.sku,
  barcode: row.barcode,
  name: row.name,
  category: row.category,
  description: row.description,
  product_status: row.product_status,
  base_price: money(row.base_price),
  price_override: row.price_override === null ? null : money(row.price_override),
  effective_price: money(row.effective_price),
  is_active: row.is_active,
  quantity: row.quantity,
  low_stock_threshold: row.low_stock_threshold,
  low_stock: row.quantity <= row.low_stock_threshold,
  /** Retired product still selling its remaining stock. */
  clearance: row.product_status === PRODUCT_STATUS.DISCONTINUED,
  assigned_at: row.assigned_at,
});

class OutletProductsService {
  /** HQ puts a product on an outlet shelf, with an optional price for that outlet only. */
  async assign(outlet: Outlet, productSlug: string, input: AssignProductInput) {
    if (outlet.status === OUTLET_STATUS.CLOSED) {
      throw createError(409, 'This outlet is closed');
    }
    const product = await productsService.getBySlugOrFail(productSlug);
    const created = await withTransaction(async (transaction) => {
      const existing = await outletProductsRepository.findAssignment(
        outlet.id,
        product.id,
        transaction
      );
      if (!existing && product.status === PRODUCT_STATUS.DISCONTINUED) {
        throw createError(409, 'A discontinued product cannot be newly assigned');
      }
      return outletProductsRepository.upsertAssignment(
        outlet.id,
        product.id,
        { price_override: input.price_override, is_active: input.is_active },
        transaction
      );
    });
    const row = await outletProductsRepository.findOne(outlet.id, product.id);
    return { created, view: toOutletProductView(row!) };
  }

  /** What the till can sell right now. */
  async catalog(outlet: Outlet, query: ListCatalogQuery) {
    const page = toPageParams(query);
    const { rows, count } = await outletProductsRepository.listCatalog(
      outlet.id,
      { search: query.search, category: query.category },
      page
    );
    return { items: rows.map(toOutletProductView), meta: buildPaginationMeta(count, page) };
  }

  /** The categories that have something to sell, for the till category tabs. */
  catalogCategories(outlet: Outlet) {
    return outletProductsRepository.catalogCategories(outlet.id);
  }

  /** Everything assigned to the outlet, sellable or not. */
  async assignments(outlet: Outlet, query: ListAssignmentsQuery) {
    const page = toPageParams(query);
    const { rows, count } = await outletProductsRepository.listAssignments(
      outlet.id,
      { search: query.search },
      page
    );
    return { items: rows.map(toOutletProductView), meta: buildPaginationMeta(count, page) };
  }
}

export const outletProductsService = new OutletProductsService();
