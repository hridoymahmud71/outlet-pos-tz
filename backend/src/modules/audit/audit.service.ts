import { Outlet } from '../../models';
import { endOfBusinessDay, startOfBusinessDay } from '../../utils/date.utils';
import { buildPaginationMeta, toPageParams } from '../../utils/pagination.utils';
import { outletsService } from '../outlets/outlets.service';
import { auditRepository } from './audit.repository';
import { ListAuditQuery } from './audit.validation';

type AuditRow = Awaited<ReturnType<typeof auditRepository.list>>['rows'][number] & {
  actor?: { username: string; name: string } | null;
  outlet?: { slug: string; name: string } | null;
};

export const toAuditView = (row: AuditRow) => ({
  event_id: row.event_id,
  event_type: row.event_type,
  actor: row.actor ? { username: row.actor.username, name: row.actor.name } : null,
  outlet: row.outlet ? { slug: row.outlet.slug, name: row.outlet.name } : null,
  entity_type: row.entity_type,
  entity_id: row.entity_id,
  payload: row.payload,
  created_at: row.created_at,
});

// Days are counted in the viewer's time zone when given, else in the business zone (BUSINESS_TZ).
const startOfDay = (day?: string, timeZone?: string) => (day ? startOfBusinessDay(day, timeZone) : undefined);
const startOfNextDay = (day?: string, timeZone?: string) => (day ? endOfBusinessDay(day, timeZone) : undefined);

class AuditService {
  private async run(query: ListAuditQuery, outletId?: number | null) {
    const page = toPageParams(query);
    const { rows, count } = await auditRepository.list(
      {
        outletId,
        eventType: query.event_type,
        entityType: query.entity_type,
        entityId: query.entity_id,
        from: startOfDay(query.from, query.tz || undefined),
        to: startOfNextDay(query.to, query.tz || undefined),
      },
      page
    );
    return {
      items: rows.map((row) => toAuditView(row as AuditRow)),
      meta: buildPaginationMeta(count, page),
    };
  }

  /**
   * HQ: every outlet and head office, optionally narrowed with ?outlet=slug (404 if unknown)
   * or ?hq=yes (only events that belong to no outlet).
   */
  async listAll(query: ListAuditQuery) {
    if (query.hq === 'yes') return this.run(query, null);
    const outlet = query.outlet
      ? await outletsService.getBySlugOrFail(query.outlet)
      : undefined;
    return this.run(query, outlet?.id);
  }

  listForOutlet(outlet: Outlet, query: ListAuditQuery) {
    return this.run(query, outlet.id);
  }
}

export const auditService = new AuditService();
