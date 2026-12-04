/**
 * Where users and roles live: head office, or one outlet. The HQ pages and an outlet's Staff and Roles
 * pages are the same screens over different endpoints (/hq/users or /outlets/:slug/users), so every
 * call takes a scope instead of the screens being copied.
 */
export type Scope = { kind: 'hq' } | { kind: 'outlet'; outletSlug: string };

export const HQ_SCOPE: Scope = { kind: 'hq' };
export const outletScope = (outletSlug: string): Scope => ({ kind: 'outlet', outletSlug });

const base = (scope: Scope) => (scope.kind === 'hq' ? '/hq' : `/outlets/${scope.outletSlug}`);
export const usersPath = (scope: Scope) => `${base(scope)}/users`;
export const rolesPath = (scope: Scope) => `${base(scope)}/roles`;
/** The audit trail of everything (head office) or of one outlet. */
export const auditPath = (scope: Scope) => (scope.kind === 'hq' ? '/audit-logs' : `/outlets/${scope.outletSlug}/audit-logs`);

/** A short string for query keys: two scopes never share cached data. */
export const scopeKey = (scope: Scope) => (scope.kind === 'hq' ? 'hq' : `outlet:${scope.outletSlug}`);
