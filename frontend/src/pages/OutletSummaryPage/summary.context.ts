import { createContext, useContext } from 'react';
import type { ReportRange } from '@/features/reports/api';
import type { DashboardDays } from '@/features/reports/schemas';

/** Everything the children of the outlet summary page share. Read it with useSummaryPage(). */
export interface SummaryPageContextValue {
  outletSlug: string;
  /** The chosen range length; it lives in the address bar. */
  days: DashboardDays;
  setDays: (days: DashboardDays) => void;
  /** The same range as inclusive days for the report endpoint. */
  range: ReportRange;
}

export const SummaryPageContext = createContext<SummaryPageContextValue | null>(null);

export function useSummaryPage(): SummaryPageContextValue {
  const value = useContext(SummaryPageContext);
  if (!value) throw new Error('useSummaryPage must be used inside <SummaryProvider>');
  return value;
}
