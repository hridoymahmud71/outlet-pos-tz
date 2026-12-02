import { api } from '@/lib/api';
import type { ApiSuccess, OutletAssignment } from '@/types/api';

export interface AssignmentListParams {
  page?: number;
  limit?: number;
  search?: string;
}

export interface AssignInput {
  /** null = sell at the base price. */
  price_override: string | null;
  is_active: boolean;
}

export const listAssignments = async (outletSlug: string, params: AssignmentListParams) => {
  const res = await api.get<ApiSuccess<OutletAssignment[]>>(`/outlets/${outletSlug}/products`, { params });
  return { items: res.data.data, meta: res.data.meta! };
};

/** Creates or replaces the assignment of one product to one outlet. */
export const assignProduct = async (outletSlug: string, productSlug: string, input: AssignInput) =>
  (await api.put<ApiSuccess<OutletAssignment>>(`/outlets/${outletSlug}/products/${productSlug}`, input)).data.data;
