import { describe, expect, it } from 'vitest';
import { HQ_SCOPE, outletScope, rolesPath, scopeKey, usersPath } from '@/lib/scope';
import { rolesLockedReason } from '@/features/users/rules';
import type { StaffUser } from '@/types/api';

const person = (username: string, roles: string[] = []) =>
  ({ username, roles: roles.map((slug) => ({ slug, name: slug })) }) as StaffUser;

describe('scope', () => {
  it('points users and roles at head office or at one outlet', () => {
    expect(usersPath(HQ_SCOPE)).toBe('/hq/users');
    expect(rolesPath(HQ_SCOPE)).toBe('/hq/roles');
    expect(usersPath(outletScope('gulshan'))).toBe('/outlets/gulshan/users');
    expect(rolesPath(outletScope('gulshan'))).toBe('/outlets/gulshan/roles');
  });

  it('keeps the cache of one place apart from another', () => {
    expect(scopeKey(HQ_SCOPE)).toBe('hq');
    expect(scopeKey(outletScope('gulshan'))).toBe('outlet:gulshan');
    expect(scopeKey(outletScope('gulshan'))).not.toBe(scopeKey(outletScope('dhanmondi')));
  });
});

describe('rolesLockedReason', () => {
  const gulshan = outletScope('gulshan');

  it('locks your own roles everywhere', () => {
    expect(rolesLockedReason(person('me'), HQ_SCOPE, 'me')).toBe('You cannot change your own roles');
    expect(rolesLockedReason(person('me'), gulshan, 'me')).toBe('You cannot change your own roles');
  });

  it('locks outlet managers in an outlet, because head office appoints them', () => {
    expect(rolesLockedReason(person('deputy', ['outlet-manager']), gulshan, 'me')).toBe(
      'Managers are appointed by head office'
    );
  });

  it('leaves everyone else open, and does not apply the manager rule at head office', () => {
    expect(rolesLockedReason(person('cashier', ['cashier']), gulshan, 'me')).toBeNull();
    expect(rolesLockedReason(person('someone', ['outlet-manager']), HQ_SCOPE, 'me')).toBeNull();
    expect(rolesLockedReason(person('cashier'), gulshan, undefined)).toBeNull();
  });
});
