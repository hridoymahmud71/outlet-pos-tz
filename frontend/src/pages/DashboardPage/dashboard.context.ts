import { createContext, useContext } from 'react';
import type { ReportRange } from '@/features/reports/api';
import type { DashboardDays } from '@/features/reports/schemas';

/** Everything the children of the dashboard share. Read it with useDashboardPage(). */
export interface DashboardContextValue {
  /** The chosen range length; it lives in the address bar. */
  days: DashboardDays;
  setDays: (days: DashboardDays) => void;
  /** The same range as inclusive days for the report endpoints. */
  range: ReportRange;
}

export const DashboardContext = createContext<DashboardContextValue | null>(null);

export function useDashboardPage(): DashboardContextValue {
  const value = useContext(DashboardContext);
  if (!value) throw new Error('useDashboardPage must be used inside <DashboardProvider>');
  return value;
}
