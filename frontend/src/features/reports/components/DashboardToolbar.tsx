import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/cn';
import { DASHBOARD_RANGES, type DashboardDays } from '../schemas';

interface Props {
  days: DashboardDays;
  onDays: (days: DashboardDays) => void;
  onRefresh: () => void;
  refreshing: boolean;
  /** "Updated 20 s ago" style text, or empty while nothing has loaded. */
  updated: string;
  /** The page heading; the same bar serves the HQ dashboard and an outlet's summary. */
  title?: string;
}

/** The range switch and the "recompute now" button. Presentational. */
export function DashboardToolbar({ days, onDays, onRefresh, refreshing, updated, title = 'Dashboard' }: Props) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="page-title">{title}</h2>
      <div className="flex flex-wrap items-center gap-3">
        {updated && <span className="text-xs text-muted">{updated}</span>}
        <div role="group" aria-label="Range" className="inline-flex overflow-hidden rounded-ui border border-border">
          {DASHBOARD_RANGES.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={value === days}
              onClick={() => onDays(value)}
              className={cn(
                'px-3 py-1.5 text-sm',
                value === days ? 'bg-primary text-primary-foreground' : 'bg-surface hover:bg-surface-2'
              )}
            >
              {value} days
            </button>
          ))}
        </div>
        <Button variant="outline" onClick={onRefresh} loading={refreshing}>
          <RefreshCw className="size-4" /> Refresh
        </Button>
      </div>
    </div>
  );
}
