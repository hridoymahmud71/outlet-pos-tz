import { formatDateTime } from '@/lib/format';
import type { Outlet } from '@/types/api';
import { DetailList, Mono } from '@/components/common/DetailList';
import { StatusBadge } from '@/components/common/StatusBadge';
import { Button } from '@/components/ui/Button';
import { OUTLET_STATUS_HELP, OUTLET_TRANSITIONS } from '../status';

interface Props {
  outlet: Outlet;
  onRename: () => void;
  onChangeStatus: () => void;
}

/** Everything about one outlet, read-only, with its two actions. Presentational. */
export function OutletOverview({ outlet, onRename, onChangeStatus }: Props) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="outline" onClick={onRename}>
          Rename
        </Button>
        {OUTLET_TRANSITIONS[outlet.status].length > 0 && (
          <Button variant="outline" onClick={onChangeStatus}>
            Change status
          </Button>
        )}
      </div>
      <DetailList
        items={[
          { label: 'Name', value: outlet.name },
          { label: 'Slug', value: <Mono>{outlet.slug}</Mono> },
          { label: 'Receipt code', value: <Mono>{outlet.code}</Mono> },
          {
            label: 'Status',
            value: (
              <div className="space-y-1">
                <StatusBadge status={outlet.status} />
                <p className="text-xs text-muted">{OUTLET_STATUS_HELP[outlet.status]}</p>
              </div>
            ),
          },
          { label: 'Status changed', value: formatDateTime(outlet.status_changed_at) },
          { label: 'Created', value: formatDateTime(outlet.created_at) },
        ]}
      />
    </div>
  );
}
