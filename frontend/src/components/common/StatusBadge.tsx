import { cn } from '@/lib/cn';

const TONE: Record<string, string> = {
  ACTIVE: 'badge-success',
  UPCOMING: 'badge-info',
  INACTIVE: 'badge-warning',
  TEMPORARILY_CLOSED: 'badge-warning',
  DISCONTINUED: 'badge-muted',
  CLOSED: 'badge-muted',
};

const label = (status: string) => status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');

/** A coloured pill for any lifecycle status (product or outlet). */
export function StatusBadge({ status }: { status: string }) {
  return <span className={cn('badge', TONE[status] ?? 'badge-muted')}>{label(status)}</span>;
}
