import { useQuery } from '@tanstack/react-query';
import { hqRolesQuery } from './queries';

/** Every HQ role, for pickers. */
export const useHqRoles = () => useQuery(hqRolesQuery);
