import { api } from '@/lib/api';
import type { ApiSuccess, Role } from '@/types/api';

/** The HQ role list (needs hq.roles.manage). */
export const listHqRoles = async () => (await api.get<ApiSuccess<Role[]>>('/hq/roles')).data.data;
