import { useOutletList } from '@/features/outlets/hooks';
import type { Scope } from '@/lib/scope';
import { Select } from '@/components/ui/Select';
import { auditEventsFor } from '../events';
import { isBackwards, type AuditFilters } from '../schemas';

/** Not a slug (slugs have no underscores), so it can never clash with an outlet. */
const HQ_OPTION = '__hq__';

interface Props {
  scope: Scope;
  filters: AuditFilters;
  onFilters: (patch: Partial<AuditFilters>) => void;
}

/** Event and date-range filters, and for head office an outlet filter. */
export function AuditToolbar({ scope, filters, onFilters }: Props) {
  const events = auditEventsFor(scope.kind);
  const backwards = isBackwards(filters);

  return (
    <>
      <h2 className="page-title mb-4">Audit log</h2>
      <div className="toolbar">
        <Select
          label="Event"
          className="w-56"
          value={filters.event_type ?? ''}
          onChange={(event) =>
            onFilters({ event_type: events.find(([type]) => type === event.target.value)?.[0] })
          }
        >
          <option value="">All events</option>
          {events.map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </Select>
        {scope.kind === 'hq' && <OutletFilter filters={filters} onFilters={onFilters} />}
        <div>
          <label htmlFor="audit-from" className="field-label">
            From
          </label>
          <input
            id="audit-from"
            type="date"
            className="input"
            value={filters.from ?? ''}
            max={filters.to}
            onChange={(event) => onFilters({ from: event.target.value || undefined })}
          />
        </div>
        <div>
          <label htmlFor="audit-to" className="field-label">
            To
          </label>
          <input
            id="audit-to"
            type="date"
            className="input"
            value={filters.to ?? ''}
            min={filters.from}
            onChange={(event) => onFilters({ to: event.target.value || undefined })}
          />
        </div>
      </div>
      {backwards && (
        <p role="alert" className="mb-3 text-sm text-danger">
          The start day is after the end day, so nothing can match.
        </p>
      )}
    </>
  );
}

/** The outlet filter: head office only, because it reads the outlet list and an outlet's staff may not. */
function OutletFilter({ filters, onFilters }: Pick<Props, 'filters' | 'onFilters'>) {
  const outlets = useOutletList({ limit: 100, status: 'all' });
  return (
    <Select
      label="Outlet"
      className="w-56"
      value={filters.hq ? HQ_OPTION : (filters.outlet ?? '')}
      onChange={(event) => {
        const value = event.target.value;
        // Head office is not an outlet, so it has its own filter; the two never combine.
        if (value === HQ_OPTION) onFilters({ hq: 'yes', outlet: undefined });
        else onFilters({ hq: undefined, outlet: value || undefined });
      }}
    >
      <option value="">All outlets and head office</option>
      <option value={HQ_OPTION}>Head office (HQ)</option>
      {outlets.data?.items.map((outlet) => (
        <option key={outlet.slug} value={outlet.slug}>
          {outlet.name}
        </option>
      ))}
    </Select>
  );
}
