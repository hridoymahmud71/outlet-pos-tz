import { createContext, useContext } from 'react';
import type { StaffUser } from '@/types/api';
import type { UserFilters } from '@/features/users/schemas';
import type { UsersDialog } from './users.reducer';

/** Everything the children of the users page share. Read it with useUsersPage(). */
export interface UsersPageContextValue {
  /** The list filters; they live in the address bar. */
  filters: UserFilters;
  setFilters: (patch: Partial<UserFilters>) => void;
  setPage: (page: number) => void;

  dialog: UsersDialog;
  openCreate: () => void;
  openEdit: (user: StaffUser) => void;
  openRoles: (user: StaffUser) => void;
  closeDialog: () => void;
}

export const UsersPageContext = createContext<UsersPageContextValue | null>(null);

export function useUsersPage(): UsersPageContextValue {
  const value = useContext(UsersPageContext);
  if (!value) throw new Error('useUsersPage must be used inside <UsersProvider>');
  return value;
}
