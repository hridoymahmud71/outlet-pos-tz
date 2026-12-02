import { api } from '@/lib/api';
import { browserTimeZone } from '@/lib/timeZone';
import type { ApiSuccess, Sale } from '@/types/api';

export interface SaleListParams {
  page?: number;
  limit?: number;
  /** A receipt code (or part of one) or a receipt number. */
  search?: string;
  status?: 'COMPLETED' | 'VOIDED';
  payment_method?: 'CASH' | 'CARD';
  /** Inclusive days, YYYY-MM-DD. */
  from?: string;
  to?: string;
}

export const listSales = async (outletSlug: string, params: SaleListParams) => {
  // The days are days in the viewer's zone, so the day picked is the day the table shows.
  const res = await api.get<ApiSuccess<Sale[]>>(`/outlets/${outletSlug}/sales`, {
    params: { ...params, tz: browserTimeZone() },
  });
  return { items: res.data.data, meta: res.data.meta! };
};

/** One receipt with its lines. */
export const getSale = async (outletSlug: string, receiptNo: number) =>
  (await api.get<ApiSuccess<Sale>>(`/outlets/${outletSlug}/sales/${receiptNo}`)).data.data;

/** Cancels a completed sale: the stock goes back and the receipt number stays used. */
export const voidSale = async (outletSlug: string, receiptNo: number, reason: string) =>
  (await api.post<ApiSuccess<Sale>>(`/outlets/${outletSlug}/sales/${receiptNo}/void`, { reason })).data.data;
