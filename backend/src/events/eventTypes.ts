import { randomUUID } from 'crypto';

/** Every event the system publishes. Names are past tense: something already happened. */
export const EVENT = {
  OUTLET_CREATED: 'outlet.created',
  OUTLET_UPDATED: 'outlet.updated',
  OUTLET_STATUS_CHANGED: 'outlet.status_changed',
  OUTLET_MANAGER_APPOINTED: 'outlet.manager_appointed',
  OUTLET_MANAGER_REMOVED: 'outlet.manager_removed',
  USER_CREATED: 'user.created',
  USER_UPDATED: 'user.updated',
  USER_ROLES_CHANGED: 'user.roles_changed',
  ROLE_CREATED: 'role.created',
  ROLE_UPDATED: 'role.updated',
  ROLE_DELETED: 'role.deleted',
  PRODUCT_CREATED: 'product.created',
  PRODUCT_UPDATED: 'product.updated',
  PRODUCT_STATUS_CHANGED: 'product.status_changed',
  OUTLET_PRODUCT_ASSIGNED: 'outlet_product.assigned',
  INVENTORY_ADJUSTED: 'inventory.adjusted',
  INVENTORY_LOW_STOCK: 'inventory.low_stock',
  SALE_COMPLETED: 'sale.completed',
  SALE_VOIDED: 'sale.voided',
} as const;
export type EventType = (typeof EVENT)[keyof typeof EVENT];

/**
 * Versioned envelope, shaped so the same events can later travel through a broker
 * (Kafka) unchanged. entity_id is the public identifier (slug, username, receipt code).
 */
export interface DomainEvent {
  event_id: string;
  type: EventType;
  version: 1;
  occurred_at: string;
  actor_user_id: number | null;
  outlet_id: number | null;
  entity_type: string;
  entity_id: string;
  payload: Record<string, unknown>;
}

export interface EventInput {
  type: EventType;
  actorUserId?: number | null;
  outletId?: number | null;
  entityType: string;
  entityId: string;
  payload?: Record<string, unknown>;
}

export const buildEvent = (input: EventInput): DomainEvent => ({
  event_id: randomUUID(),
  type: input.type,
  version: 1,
  occurred_at: new Date().toISOString(),
  actor_user_id: input.actorUserId ?? null,
  outlet_id: input.outletId ?? null,
  entity_type: input.entityType,
  entity_id: input.entityId,
  payload: input.payload ?? {},
});
