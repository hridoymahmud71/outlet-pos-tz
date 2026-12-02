import { Request } from 'express';
import { EVENT, EventInput } from '../../events/eventTypes';
import { RoleView } from './roles.types';

const base = (req: Request) => ({
  actorUserId: req.auth!.user.id,
  outletId: req.outlet?.id ?? null,
  entityType: 'role',
});

export const roleCreated = (req: Request, role: RoleView): EventInput => ({
  ...base(req),
  type: EVENT.ROLE_CREATED,
  entityId: role.slug,
  payload: { name: role.name, permissions: role.permissions },
});

export const roleUpdated = (req: Request, role: RoleView): EventInput => ({
  ...base(req),
  type: EVENT.ROLE_UPDATED,
  entityId: role.slug,
  payload: { name: role.name, permissions: role.permissions },
});

/** The delete response has no body, so the slug comes from the URL. */
export const roleDeleted = (req: Request): EventInput => ({
  ...base(req),
  type: EVENT.ROLE_DELETED,
  entityId: req.params.roleSlug,
});
