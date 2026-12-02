import { Request } from 'express';
import { EVENT, EventInput } from '../../events/eventTypes';
import { outletsService } from './outlets.service';

type OutletResult = { slug: string; code: string; name: string; status: string };

const actor = (req: Request) => req.auth!.user.id;

/** The new outlet has no id in the response, so it is looked up by slug. */
export const outletCreated = async (
  req: Request,
  outlet: OutletResult
): Promise<EventInput> => ({
  type: EVENT.OUTLET_CREATED,
  actorUserId: actor(req),
  outletId: (await outletsService.getBySlugOrFail(outlet.slug)).id,
  entityType: 'outlet',
  entityId: outlet.slug,
  payload: { name: outlet.name, code: outlet.code, status: outlet.status },
});

export const outletUpdated = (req: Request, outlet: OutletResult): EventInput => ({
  type: EVENT.OUTLET_UPDATED,
  actorUserId: actor(req),
  outletId: req.outlet!.id,
  entityType: 'outlet',
  entityId: outlet.slug,
  payload: { name: outlet.name },
});

export const outletStatusChanged = (req: Request, outlet: OutletResult): EventInput => ({
  type: EVENT.OUTLET_STATUS_CHANGED,
  actorUserId: actor(req),
  outletId: req.outlet!.id,
  entityType: 'outlet',
  entityId: outlet.slug,
  payload: { from: req.outlet!.status, to: outlet.status },
});

export const managerAppointed = (req: Request, manager: { username: string }): EventInput => ({
  type: EVENT.OUTLET_MANAGER_APPOINTED,
  actorUserId: actor(req),
  outletId: req.outlet!.id,
  entityType: 'user',
  entityId: manager.username,
  payload: { outlet: req.outlet!.slug },
});

export const managerRemoved = (req: Request): EventInput => ({
  type: EVENT.OUTLET_MANAGER_REMOVED,
  actorUserId: actor(req),
  outletId: req.outlet!.id,
  entityType: 'user',
  entityId: req.params.username,
  payload: { outlet: req.outlet!.slug },
});
