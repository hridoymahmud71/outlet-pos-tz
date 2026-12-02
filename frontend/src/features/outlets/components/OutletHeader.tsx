import { Link } from '@tanstack/react-router';
import { ArrowLeft } from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/common/PageStates';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useOutlet } from '../hooks';

/** Name, code and status of one outlet, with a way back to the list. */
export function OutletHeader({ outletSlug }: { outletSlug: string }) {
  const outlet = useOutlet(outletSlug);
  usePageTitle(outlet.data?.name ?? 'Outlet');

  return (
    <div className="mb-4">
      <Link to="/hq/outlets" className="inline-flex items-center gap-1 text-sm text-muted hover:text-foreground">
        <ArrowLeft className="size-4" /> All outlets
      </Link>
      {outlet.isPending && <LoadingState label="Loading outlet" />}
      {outlet.isError && <ErrorState error={outlet.error} onRetry={() => void outlet.refetch()} />}
      {outlet.isSuccess && (
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <EntityImage kind="outlet" className="size-14" />
          <h2 className="page-title">{outlet.data.name}</h2>
          <StatusBadge status={outlet.data.status} />
          <span className="text-sm text-muted">Receipt code {outlet.data.code}</span>
        </div>
      )}
    </div>
  );
}
