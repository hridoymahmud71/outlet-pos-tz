import { Link } from '@tanstack/react-router';
import { formatDateTime } from '@/lib/format';
import type { Outlet } from '@/types/api';
import { EntityImage } from '@/components/common/EntityImage';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';
import { OUTLET_TRANSITIONS } from '../status';

interface Props {
  outlets: Outlet[];
  onRename: (outlet: Outlet) => void;
  onChangeStatus: (outlet: Outlet) => void;
}

/** Presentational: renders rows and reports clicks. No queries, no page state. */
export function OutletsTable({ outlets, onRename, onChangeStatus }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>Outlet</th>
            <th>Receipt code</th>
            <th>Status</th>
            <th className="hidden md:table-cell">Status changed</th>
            <th>
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {outlets.map((outlet) => (
            <tr key={outlet.slug}>
              <td>
                <div className="flex items-center gap-3">
                  <EntityImage kind="outlet" />
                  <Link
                    to="/hq/outlets/$outletSlug"
                    params={{ outletSlug: outlet.slug }}
                    className="font-medium text-primary hover:underline"
                  >
                    {outlet.name}
                  </Link>
                </div>
              </td>
              <td className="tabular-nums">{outlet.code}</td>
              <td>
                <StatusBadge status={outlet.status} />
              </td>
              <td className="hidden md:table-cell">{formatDateTime(outlet.status_changed_at)}</td>
              <td>
                <div className="flex justify-end gap-1">
                  <Button variant="ghost" onClick={() => onRename(outlet)}>
                    Rename
                  </Button>
                  {OUTLET_TRANSITIONS[outlet.status].length > 0 && (
                    <Button variant="ghost" onClick={() => onChangeStatus(outlet)}>
                      Status
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
