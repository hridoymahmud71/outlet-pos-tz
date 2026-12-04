import { createContext, useContext } from 'react';
import type { UserFilters } from '@/features/users/schemas';
import type { Scope } from '@/lib/scope';
import type { StaffUser } from '@/types/api';
import type { UsersDialog } from '@/pages/UsersPage/users.reducer';

/** Everything the children of the staff page share. Read it with useStaffPage(). */
export interface StaffPageContextValue {
  outletSlug: string;
  /** This outlet, as the scope the users and roles features take. */
  scope: Scope;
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

export const StaffPageContext = createContext<StaffPageContextValue | null>(null);

export function useStaffPage(): StaffPageContextValue {
  const value = useContext(StaffPageContext);
  if (!value) throw new Error('useStaffPage must be used inside <StaffProvider>');
  return value;
}
