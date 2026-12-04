import { Link } from '@tanstack/react-router';
import { ArrowLeft, Store } from 'lucide-react';
import { ErrorState, LoadingState } from '@/components/common/PageStates';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useNavItems } from '@/hooks/useNavItems';
import { usePageTitle } from '@/hooks/usePageTitle';
import { PERM } from '@/lib/permissions';
import { useCan } from '@/store/hooks';
import { buttonClasses } from '@/components/ui/button-styles';
import { useOutlet } from '../hooks';

/** Name, code and status of one outlet, with a way back to the list. */
export function OutletHeader({ outletSlug }: { outletSlug: string }) {
  const outlet = useOutlet(outletSlug);
  const can = useCan();
  // The first outlet page this person may use (a supervisor has no till, a stock keeper starts on inventory).
  const entry = useNavItems('/outlet/$outletSlug/')[0]?.to;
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
          {/* Only people allowed to enter outlets from head office see the way in. */}
          {can(PERM.OUTLETS_ACCESS) && entry && (
            <Link
              to={entry as never}
              params={{ outletSlug } as never}
              className={`${buttonClasses('outline')} ml-auto`}
            >
              <Store className="size-4" /> Open store
            </Link>
          )}
        </div>
      )}
      {/* Stock, staff and sales live inside the outlet, so say how to get there (or how to be allowed to). */}
      {outlet.isSuccess && (
        <p className="mt-2 text-sm text-muted">
          {can(PERM.OUTLETS_ACCESS)
            ? entry
              ? "Stock, staff, roles and sales are managed inside the outlet: use Open store to work there as head office."
              : "You may enter outlets, but your role holds no outlet permission yet (such as inventory or sales). Ask a Super Admin."
            : "Stock, staff, roles and sales are managed inside the outlet. To work there from head office you need the outlets.access permission: ask a Super Admin."}
        </p>
      )}
    </div>
  );
}
