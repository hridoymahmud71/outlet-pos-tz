import { formatDateTime } from '@/lib/format';
import type { AuditEntry } from '@/types/api';
import { Mono } from '@/components/common/DetailList';
import { eventLabel } from '../events';

interface Props {
  entries: AuditEntry[];
  /** The outlet column; an outlet's own trail leaves it out, as every line is that outlet. */
  showOutlet?: boolean;
}

/** Presentational: one row per event, with the raw details one click away. */
export function AuditTable({ entries, showOutlet = true }: Props) {
  return (
    <div className="table-wrap">
      <table className="table">
        <thead>
          <tr>
            <th>When</th>
            <th>Event</th>
            <th className="hidden md:table-cell">By</th>
            {showOutlet && <th className="hidden md:table-cell">Outlet</th>}
            <th>About</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.event_id}>
              <td className="whitespace-nowrap text-sm">{formatDateTime(entry.created_at)}</td>
              <td>
                <div className="font-medium">{eventLabel(entry.event_type)}</div>
                <Mono>{entry.event_type}</Mono>
              </td>
              <td className="hidden md:table-cell">
                {entry.actor ? (
                  <>
                    {entry.actor.name}
                    <div className="text-xs text-muted">{entry.actor.username}</div>
                  </>
                ) : (
                  <span className="text-muted">System</span>
                )}
              </td>
              {showOutlet && (
                <td className="hidden md:table-cell">
                  {entry.outlet?.name ?? <span className="text-muted">Head office</span>}
                </td>
              )}
              <td>
                <div className="text-sm">
                  {entry.entity_type}
                  {entry.entity_id ? ` · ${entry.entity_id}` : ''}
                </div>
                {entry.payload && Object.keys(entry.payload).length > 0 && (
                  <details className="text-xs text-muted">
                    <summary className="cursor-pointer">Details</summary>
                    <pre className="mt-1 max-w-sm overflow-x-auto whitespace-pre-wrap">
                      {JSON.stringify(entry.payload, null, 2)}
                    </pre>
                  </details>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
