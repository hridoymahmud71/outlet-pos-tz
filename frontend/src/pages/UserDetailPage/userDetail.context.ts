import { createContext, useContext } from 'react';
import type { UserDetailDialog } from './userDetail.reducer';

/** Everything the children of the user detail page share. Read it with useUserDetailPage(). */
export interface UserDetailContextValue {
  username: string;
  dialog: UserDetailDialog;
  openEdit: () => void;
  openRoles: () => void;
  closeDialog: () => void;
}

export const UserDetailContext = createContext<UserDetailContextValue | null>(null);

export function useUserDetailPage(): UserDetailContextValue {
  const value = useContext(UserDetailContext);
  if (!value) throw new Error('useUserDetailPage must be used inside <UserDetailProvider>');
  return value;
}
