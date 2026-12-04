import { eventBus } from '../../events/eventBus';
import { EVENT } from '../../events/eventTypes';
import { clearPermissionCache } from './auth.service';

/**
 * Anything that can change what a user is allowed to do clears the permission cache.
 * Clearing everyone is deliberate: these changes are rare, and a missed eviction would
 * leave a removed permission in force.
 */
const CHANGES_PERMISSIONS = [
  EVENT.USER_ROLES_CHANGED,
  EVENT.USER_UPDATED,
  EVENT.ROLE_UPDATED,
  EVENT.ROLE_DELETED,
  EVENT.OUTLET_MANAGER_APPOINTED,
  EVENT.OUTLET_MANAGER_REMOVED,
] as const;

export const registerAuthListeners = () => {
  for (const type of CHANGES_PERMISSIONS) {
    eventBus.subscribe(type, () => clearPermissionCache());
  }
};
