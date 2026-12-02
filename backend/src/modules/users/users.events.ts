import { Request } from 'express';
import { EVENT, EventInput } from '../../events/eventTypes';
import { UserView } from './users.types';

const base = (req: Request) => ({
  actorUserId: req.auth!.user.id,
  // HQ users have no outlet; outlet routes set req.outlet.
  outletId: req.outlet?.id ?? null,
  entityType: 'user',
});

export const userCreated = (req: Request, user: UserView): EventInput => ({
  ...base(req),
  type: EVENT.USER_CREATED,
  entityId: user.username,
  payload: { name: user.name, roles: user.roles.map((role) => role.slug) },
});

/** Only field names are recorded, never values (a password change must not leak). */
export const userUpdated = (req: Request, user: UserView): EventInput => ({
  ...base(req),
  type: EVENT.USER_UPDATED,
  entityId: user.username,
  payload: { fields: Object.keys(req.body ?? {}), is_active: user.is_active },
});

export const userRolesChanged = (req: Request, user: UserView): EventInput => ({
  ...base(req),
  type: EVENT.USER_ROLES_CHANGED,
  entityId: user.username,
  payload: { roles: user.roles.map((role) => role.slug) },
});
