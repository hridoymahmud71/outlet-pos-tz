import { api } from '@/lib/api';
import type { ApiSuccess, StockItem } from '@/types/api';

export interface StockListParams {
  page?: number;
  limit?: number;
  /** Name, SKU or barcode. */
  search?: string;
  /** yes = only products at or below their low-stock level; no = only the others. */
  low_stock?: 'yes' | 'no';
}

export const listStock = async (outletSlug: string, params: StockListParams) => {
  const res = await api.get<ApiSuccess<StockItem[]>>(`/outlets/${outletSlug}/inventory`, { params });
  return { items: res.data.data, meta: res.data.meta! };
};

export interface StockChange {
  /** Relative: +5 received, -2 damaged. Never an absolute count. */
  change?: number;
  low_stock_threshold?: number;
}

export const adjustStock = async (outletSlug: string, productSlug: string, input: StockChange) =>
  (await api.patch<ApiSuccess<StockItem>>(`/outlets/${outletSlug}/inventory/${productSlug}`, input)).data.data;
