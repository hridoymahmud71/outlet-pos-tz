import type { Scope } from '@/lib/scope';
import type { StaffUser } from '@/types/api';

/** The system role every outlet gets; HQ appoints and removes managers, so the staff pages never touch it. */
export const OUTLET_MANAGER_ROLE = 'outlet-manager';

/**
 * Why this person's roles cannot be changed from here, or null when they can. The server enforces
 * the same rules; showing them first saves a refusal.
 */
export const rolesLockedReason = (user: StaffUser, scope: Scope, me: string | undefined): string | null => {
  if (user.username === me) return 'You cannot change your own roles';
  if (scope.kind === 'outlet' && user.roles.some((role) => role.slug === OUTLET_MANAGER_ROLE)) {
    return 'Managers are appointed by head office';
  }
  return null;
};
