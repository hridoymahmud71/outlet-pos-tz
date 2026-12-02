import { useOutletList } from '@/features/outlets/hooks';
import { Select } from '@/components/ui/Select';
import { AUDIT_EVENTS } from '../events';
import { isBackwards, type AuditFilters } from '../schemas';

interface Props {
  filters: AuditFilters;
  onFilters: (patch: Partial<AuditFilters>) => void;
}

/** Event, outlet and date-range filters. */
export function AuditToolbar({ filters, onFilters }: Props) {
  const outlets = useOutletList({ limit: 100, status: 'all' });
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
            onFilters({ event_type: AUDIT_EVENTS.find(([type]) => type === event.target.value)?.[0] })
          }
        >
          <option value="">All events</option>
          {AUDIT_EVENTS.map(([type, label]) => (
            <option key={type} value={type}>
              {label}
            </option>
          ))}
        </Select>
        <Select
          label="Outlet"
          className="w-48"
          value={filters.outlet ?? ''}
          onChange={(event) => onFilters({ outlet: event.target.value || undefined })}
        >
          <option value="">All outlets</option>
          {outlets.data?.items.map((outlet) => (
            <option key={outlet.slug} value={outlet.slug}>
              {outlet.name}
            </option>
          ))}
        </Select>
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
