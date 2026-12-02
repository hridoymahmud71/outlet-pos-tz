import { createContext, useContext } from 'react';
import type { Role } from '@/types/api';
import type { RolesDialog } from './roles.reducer';

/** Everything the children of the roles page share. Read it with useRolesPage(). */
export interface RolesPageContextValue {
  dialog: RolesDialog;
  openCreate: () => void;
  openRole: (role: Role) => void;
  openDelete: (role: Role) => void;
  closeDialog: () => void;
}

export const RolesPageContext = createContext<RolesPageContextValue | null>(null);

export function useRolesPage(): RolesPageContextValue {
  const value = useContext(RolesPageContext);
  if (!value) throw new Error('useRolesPage must be used inside <RolesProvider>');
  return value;
}
