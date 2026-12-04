import { api } from '@/lib/api';
import type { ApiSuccess, OutletSummary, ReportMeta, RevenueByOutlet, TopProductsByOutlet } from '@/types/api';

export interface ReportRange {
  /** Inclusive days, YYYY-MM-DD. */
  from: string;
  to: string;
  /** Skip the server cache and recompute now. */
  fresh?: 'yes';
}

const unwrap = <T>(res: { data: ApiSuccess<T> }) => ({
  data: res.data.data,
  meta: res.data.meta as unknown as ReportMeta,
});

export const getRevenueByOutlet = async (range: ReportRange) =>
  unwrap(await api.get<ApiSuccess<RevenueByOutlet>>('/reports/revenue-by-outlet', { params: range }));

export const getTopProducts = async (range: ReportRange, limit = 5) =>
  unwrap(await api.get<ApiSuccess<TopProductsByOutlet>>('/reports/top-products', { params: { ...range, limit } }));

export const getOutletSummary = async (outletSlug: string, range: ReportRange) =>
  unwrap(await api.get<ApiSuccess<OutletSummary>>(`/outlets/${outletSlug}/reports/summary`, { params: range }));
