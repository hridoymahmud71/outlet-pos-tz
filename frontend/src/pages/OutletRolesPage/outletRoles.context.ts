import { createContext, useContext } from 'react';
import type { Scope } from '@/lib/scope';
import type { Role } from '@/types/api';
import type { RolesDialog } from '@/pages/RolesPage/roles.reducer';

/** Everything the children of an outlet's roles page share. Read it with useOutletRolesPage(). */
export interface OutletRolesPageContextValue {
  outletSlug: string;
  /** This outlet, as the scope the users and roles features take. */
  scope: Scope;
  dialog: RolesDialog;
  openCreate: () => void;
  openRole: (role: Role) => void;
  openDelete: (role: Role) => void;
  closeDialog: () => void;
}

export const OutletRolesPageContext = createContext<OutletRolesPageContextValue | null>(null);

export function useOutletRolesPage(): OutletRolesPageContextValue {
  const value = useContext(OutletRolesPageContext);
  if (!value) throw new Error('useOutletRolesPage must be used inside <OutletRolesProvider>');
  return value;
}
