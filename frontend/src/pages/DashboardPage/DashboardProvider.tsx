import { useCallback, useMemo, type ReactNode } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { lastDays } from '@/features/reports/dates';
import { DEFAULT_DAYS } from '@/features/reports/schemas';
import { DashboardContext, type DashboardContextValue } from './dashboard.context';

const route = getRouteApi('/_authed/hq/dashboard/');

/** Owns the page state: the range, which lives in the URL. Nothing else is shared. */
export function DashboardProvider({ children }: { children: ReactNode }) {
  const search = route.useSearch();
  const navigate = route.useNavigate();
  const days = search.days ?? DEFAULT_DAYS;

  const setDays = useCallback<DashboardContextValue['setDays']>(
    (next) => void navigate({ search: { days: next }, replace: true }),
    [navigate]
  );
  const range = useMemo(() => lastDays(days), [days]);
  const value = useMemo<DashboardContextValue>(() => ({ days, setDays, range }), [days, setDays, range]);

  return <DashboardContext.Provider value={value}>{children}</DashboardContext.Provider>;
}
