import { createContext, useContext } from 'react';
import type { DetailTab } from '@/features/outlets/schemas';
import type { OutletAssignment, StaffUser } from '@/types/api';
import type { OutletDetailDialog } from './outletDetail.reducer';

/** Everything the children of the outlet detail page share. Read it with useOutletDetailPage(). */
export interface OutletDetailContextValue {
  outletSlug: string;
  /** The open tab; it lives in the address bar. */
  tab: DetailTab;
  setTab: (tab: DetailTab) => void;

  dialog: OutletDetailDialog;
  openRename: () => void;
  openStatus: () => void;
  openAppoint: () => void;
  openRemove: (manager: StaffUser) => void;
  openAssign: () => void;
  openEditAssignment: (assignment: OutletAssignment) => void;
  closeDialog: () => void;
}

export const OutletDetailContext = createContext<OutletDetailContextValue | null>(null);

export function useOutletDetailPage(): OutletDetailContextValue {
  const value = useContext(OutletDetailContext);
  if (!value) throw new Error('useOutletDetailPage must be used inside <OutletDetailProvider>');
  return value;
}
