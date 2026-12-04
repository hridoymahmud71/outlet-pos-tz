import type { OutletStatus } from '@/types/api';

const MESSAGE: Record<Exclude<OutletStatus, 'ACTIVE'>, string> = {
  UPCOMING: 'This outlet has not opened yet, so sales are switched off.',
  TEMPORARILY_CLOSED: 'This outlet is temporarily closed, so sales are switched off.',
  CLOSED: 'This outlet is closed for good, so sales are switched off.',
};

/** A notice above the till when the outlet cannot sell. Renders nothing while it is open. */
export function OutletClosedBanner({ status }: { status: OutletStatus | null }) {
  if (!status || status === 'ACTIVE') return null;
  return (
    <p role="status" className="mb-3 rounded-ui border border-warning bg-warning/10 p-3 text-sm">
      {MESSAGE[status]}
    </p>
  );
}
