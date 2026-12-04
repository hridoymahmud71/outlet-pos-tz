import { api } from '@/lib/api';
import type { ApiSuccess, Outlet, OutletStatus, StaffUser } from '@/types/api';

export interface OutletListParams {
  page?: number;
  limit?: number;
  search?: string;
  status?: OutletStatus | 'all';
}

export interface CreateOutletInput {
  name: string;
  code: string;
  status: 'UPCOMING' | 'ACTIVE';
}

/** Appoint an existing outlet user, or create a new manager account. Exactly one of the two. */
export type AppointManagerInput =
  | { existing_username: string }
  | { new_user: { name: string; email: string; username: string; password: string } };

export const listOutlets = async (params: OutletListParams) => {
  const res = await api.get<ApiSuccess<Outlet[]>>('/outlets', { params });
  return { items: res.data.data, meta: res.data.meta! };
};

export const getOutlet = async (slug: string) => (await api.get<ApiSuccess<Outlet>>(`/outlets/${slug}`)).data.data;

export const createOutlet = async (input: CreateOutletInput) =>
  (await api.post<ApiSuccess<Outlet>>('/outlets', input)).data.data;

export const renameOutlet = async (slug: string, name: string) =>
  (await api.patch<ApiSuccess<Outlet>>(`/outlets/${slug}`, { name })).data.data;

export const changeOutletStatus = async (slug: string, status: OutletStatus) =>
  (await api.patch<ApiSuccess<Outlet>>(`/outlets/${slug}/status`, { status })).data.data;

export const listManagers = async (slug: string) =>
  (await api.get<ApiSuccess<StaffUser[]>>(`/outlets/${slug}/managers`)).data.data;

export const appointManager = async (slug: string, input: AppointManagerInput) =>
  (await api.post<ApiSuccess<StaffUser>>(`/outlets/${slug}/managers`, input)).data.data;

export const removeManager = async (slug: string, username: string) => {
  await api.delete(`/outlets/${slug}/managers/${username}`);
};
