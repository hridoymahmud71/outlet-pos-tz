import { Op, WhereOptions } from 'sequelize';
import { DomainEvent } from '../../events/eventTypes';
import { AuditLog, Outlet, User } from '../../models';
import { PageParams } from '../../utils/pagination.utils';

class AuditRepository {
  /** Idempotent: an event id is stored once, a repeat delivery is ignored. */
  record(event: DomainEvent) {
    return AuditLog.bulkCreate(
      [
        {
          event_id: event.event_id,
          event_type: event.type,
          actor_user_id: event.actor_user_id,
          outlet_id: event.outlet_id,
          entity_type: event.entity_type,
          entity_id: event.entity_id,
          payload: event.payload,
          created_at: new Date(event.occurred_at),
        },
      ] as never,
      { ignoreDuplicates: true }
    );
  }

  list(
    filter: {
      /** null = only events that belong to no outlet (head office). */
      outletId?: number | null;
      eventType?: string;
      entityType?: string;
      entityId?: string;
      from?: Date;
      to?: Date;
    },
    { limit, offset }: PageParams
  ) {
    const where: WhereOptions = {};
    if (filter.outletId !== undefined) Object.assign(where, { outlet_id: filter.outletId });
    if (filter.eventType) Object.assign(where, { event_type: filter.eventType });
    if (filter.entityType) Object.assign(where, { entity_type: filter.entityType });
    if (filter.entityId) Object.assign(where, { entity_id: filter.entityId });
    const range: Record<symbol, Date> = {};
    if (filter.from) range[Op.gte] = filter.from;
    if (filter.to) range[Op.lt] = filter.to;
    if (filter.from || filter.to) Object.assign(where, { created_at: range });
    return AuditLog.findAndCountAll({
      where,
      include: [
        { model: User, as: 'actor', attributes: ['username', 'name'] },
        { model: Outlet, as: 'outlet', attributes: ['slug', 'name'] },
      ],
      order: [['id', 'DESC']],
      limit,
      offset,
    });
  }
}

export const auditRepository = new AuditRepository();
