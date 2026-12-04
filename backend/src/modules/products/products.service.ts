import createError from 'http-errors';
import { UniqueConstraintError } from 'sequelize';
import { PRODUCT_STATUS, ProductStatus } from '../../constants/status.constant';
import { Product } from '../../models';
import { buildPaginationMeta, toPageParams } from '../../utils/pagination.utils';
import { uniqueSlug } from '../../utils/slug.utils';
import { fromCents, toCents } from '../../utils/money.utils';
import { productsRepository } from './products.repository';
import {
  CreateProductInput,
  ListProductsQuery,
  UpdateProductInput,
} from './products.validation';

export const toProductView = (product: Product) => ({
  slug: product.slug,
  sku: product.sku,
  barcode: product.barcode,
  name: product.name,
  category: product.category,
  description: product.description,
  base_price: fromCents(toCents(product.base_price)),
  status: product.status,
  status_changed_at: product.status_changed_at,
  created_at: product.created_at,
});

/** Allowed status moves. DISCONTINUED is final: the product is retired but its history stays. */
const TRANSITIONS: Record<ProductStatus, ProductStatus[]> = {
  UPCOMING: [PRODUCT_STATUS.ACTIVE, PRODUCT_STATUS.DISCONTINUED],
  ACTIVE: [PRODUCT_STATUS.INACTIVE, PRODUCT_STATUS.DISCONTINUED],
  INACTIVE: [PRODUCT_STATUS.ACTIVE, PRODUCT_STATUS.DISCONTINUED],
  DISCONTINUED: [],
};

class ProductsService {
  async getBySlugOrFail(slug: string) {
    const product = await productsRepository.findBySlug(slug);
    if (!product) throw createError(404, 'Product not found');
    return product;
  }

  async get(slug: string) {
    return toProductView(await this.getBySlugOrFail(slug));
  }

  /** Every category in use, A to Z: the choices for the category filter. */
  categories() {
    return productsRepository.distinctCategories();
  }

  async list(query: ListProductsQuery) {
    const page = toPageParams(query);
    // Default: everything except retired products.
    const statuses =
      query.status === 'all'
        ? []
        : query.status
          ? [query.status]
          : [PRODUCT_STATUS.UPCOMING, PRODUCT_STATUS.ACTIVE, PRODUCT_STATUS.INACTIVE];
    const { rows, count } = await productsRepository.list(
      { search: query.search, category: query.category, statuses },
      page
    );
    return { items: rows.map(toProductView), meta: buildPaginationMeta(count, page) };
  }

  async create(input: CreateProductInput) {
    if (await productsRepository.skuExists(input.sku)) {
      throw createError(409, 'This SKU is already in use');
    }
    if (input.barcode && (await productsRepository.barcodeTaken(input.barcode))) {
      throw createError(409, 'This barcode is already in use');
    }
    const slug = await uniqueSlug(input.name, (candidate) =>
      productsRepository.slugExists(candidate)
    );
    try {
      const product = await productsRepository.create({
        slug,
        sku: input.sku,
        barcode: input.barcode,
        name: input.name,
        category: input.category,
        description: input.description,
        base_price: input.base_price,
        status: input.status,
      });
      return toProductView(product);
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw createError(409, 'A product with this SKU, barcode or name already exists');
      }
      throw error;
    }
  }

  /** The slug and SKU never change, so URLs, receipts and reports stay stable. */
  async update(slug: string, input: UpdateProductInput) {
    const product = await this.getBySlugOrFail(slug);
    if (
      input.barcode &&
      input.barcode !== product.barcode &&
      (await productsRepository.barcodeTaken(input.barcode, product.id))
    ) {
      throw createError(409, 'This barcode is already in use');
    }
    const changes: Record<string, unknown> = {};
    for (const key of ['name', 'barcode', 'category', 'description', 'base_price'] as const) {
      if (input[key] !== undefined) changes[key] = input[key];
    }
    try {
      await productsRepository.update(product.id, changes);
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw createError(409, 'This barcode is already in use');
      }
      throw error;
    }
    return this.get(slug);
  }

  async changeStatus(slug: string, next: ProductStatus) {
    const product = await this.getBySlugOrFail(slug);
    if (!TRANSITIONS[product.status as ProductStatus].includes(next)) {
      throw createError(409, `A product that is ${product.status} cannot become ${next}`);
    }
    await productsRepository.updateStatus(product.id, next);
    return this.get(slug);
  }
}

export const productsService = new ProductsService();
