import { Badge } from '@/components/ui/Badge';

const TONE: Record<string, string> = {
  ACTIVE: 'bg-success/15 text-success',
  UPCOMING: 'bg-accent/15 text-accent',
  INACTIVE: 'bg-warning/15 text-warning',
  TEMPORARILY_CLOSED: 'bg-warning/15 text-warning',
  DISCONTINUED: 'bg-surface-2 text-muted',
  CLOSED: 'bg-surface-2 text-muted',
};

const label = (status: string) => status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, ' ');

/** A coloured pill for any lifecycle status (product or outlet). */
export function StatusBadge({ status }: { status: string }) {
  return <Badge className={TONE[status] ?? 'bg-surface-2 text-muted'}>{label(status)}</Badge>;
}
