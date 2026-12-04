import { useCallback, useMemo, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { lastDays } from '@/features/reports/dates';
import { DEFAULT_DAYS } from '@/features/reports/schemas';
import { SummaryPageContext, type SummaryPageContextValue } from './summary.context';

const route = getRouteApi('/_authed/outlet/$outletSlug/summary/');

/** Owns the page state: which outlet (from the URL) and the range, which also lives in the URL. */
export function SummaryProvider({ children }: { children: ReactNode }) {
  const { outletSlug } = route.useParams();
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const days = search.days ?? DEFAULT_DAYS;

  const setDays = useCallback<SummaryPageContextValue['setDays']>(
    (next) => void navigate({ search: { days: next }, replace: true }),
    [navigate]
  );
  const range = useMemo(() => lastDays(days), [days]);
  const value = useMemo<SummaryPageContextValue>(
    () => ({ outletSlug, days, setDays, range }),
    [outletSlug, days, setDays, range]
  );

  return <SummaryPageContext.Provider value={value}>{children}</SummaryPageContext.Provider>;
}
