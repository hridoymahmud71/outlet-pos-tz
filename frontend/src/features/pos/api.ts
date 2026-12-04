import { api } from '@/lib/api';
import type { ApiSuccess, OutletAssignment, PageMeta, Sale } from '@/types/api';

/** How many products one request brings. The till asks for the next page as the cashier scrolls. */
export const CATALOG_PAGE_SIZE = 24;

export interface CatalogParams {
  search?: string;
  category?: string;
  page?: number;
  limit?: number;
}

export interface CatalogPage {
  items: OutletAssignment[];
  meta: PageMeta;
}

/** One page of what this till can sell right now. Search and category are filtered by the server. */
export const getCatalogPage = async (outletSlug: string, params: CatalogParams): Promise<CatalogPage> => {
  const res = await api.get<ApiSuccess<OutletAssignment[]>>(`/outlets/${outletSlug}/catalog`, { params });
  return { items: res.data.data, meta: res.data.meta! };
};

/** The categories that have something to sell, for the tabs (so they never depend on what was loaded). */
export const getCatalogCategories = async (outletSlug: string) =>
  (await api.get<ApiSuccess<string[]>>(`/outlets/${outletSlug}/catalog/categories`)).data.data;

export interface SaleInput {
  payment_method: 'CASH' | 'CARD';
  items: { product_slug: string; quantity: number }[];
}

/**
 * Only slugs and quantities are sent: the server prices the sale. The server answers 201 for a new sale and
 * 200 when the same Idempotency-Key was already used (a retry after a lost answer): then nothing was charged twice.
 */
export const createSale = async (outletSlug: string, idempotencyKey: string, input: SaleInput) => {
  const res = await api.post<ApiSuccess<Sale>>(`/outlets/${outletSlug}/sales`, input, {
    headers: { 'Idempotency-Key': idempotencyKey },
  });
  return { sale: res.data.data, replayed: res.status === 200 };
};
