import { api } from '@/lib/api';
import type { ApiSuccess, OutletAssignment, Sale } from '@/types/api';

export interface CatalogParams {
  search?: string;
}

/** What this till can sell right now. An outlet's catalog is small, so one page of 100 is all of it. */
export const getCatalog = async (outletSlug: string, params: CatalogParams) =>
  (await api.get<ApiSuccess<OutletAssignment[]>>(`/outlets/${outletSlug}/catalog`, { params: { ...params, limit: 100 } }))
    .data.data;

export interface SaleInput {
  payment_method: 'CASH' | 'CARD';
  items: { product_slug: string; quantity: number }[];
}

/** Only slugs and quantities are sent: the server prices the sale. */
export const createSale = async (outletSlug: string, idempotencyKey: string, input: SaleInput) =>
  (
    await api.post<ApiSuccess<Sale>>(`/outlets/${outletSlug}/sales`, input, {
      headers: { 'Idempotency-Key': idempotencyKey },
    })
  ).data.data;
