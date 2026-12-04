import { http, HttpResponse } from 'msw';
import type { PermissionInfo, Role, StaffUser } from '@/types/api';

export const staffUser = (over: Partial<StaffUser> = {}): StaffUser => ({
  username: 'gulshan-cashier',
  name: 'Gulshan Cashier',
  email: 'cashier@x.test',
  is_active: true,
  last_login_at: null,
  created_at: '2026-01-01T00:00:00Z',
  outlet_slug: 'gulshan',
  roles: [{ slug: 'cashier', name: 'Cashier' }],
  ...over,
});

export const outletRole = (over: Partial<Role> = {}): Role => ({
  slug: 'cashier',
  name: 'Cashier',
  scope: 'OUTLET',
  is_system: false,
  permissions: ['pos.sell', 'sales.view'],
  user_count: 1,
  ...over,
});

/** The outlet-scope permission catalog (what the server returns for ?scope=OUTLET). */
export const OUTLET_CATALOG: PermissionInfo[] = [
  { code: 'pos.sell', scope: 'OUTLET', description: 'Sell at the till' },
  { code: 'sales.view', scope: 'OUTLET', description: 'View sales and receipts' },
  { code: 'sales.void', scope: 'OUTLET', description: 'Void completed sales' },
  { code: 'inventory.manage', scope: 'OUTLET', description: 'Adjust stock' },
];

const HQ_CATALOG: PermissionInfo[] = [
  { code: 'catalog.manage', scope: 'HQ', description: 'Create and edit products' },
  ...OUTLET_CATALOG,
];

/**
 * Answers the staff and roles of one outlet like the real server: user lists with search, the access filter and
 * paging, creating and editing people, replacing their roles, the roles of the outlet (create, edit, delete),
 * and the permission catalog (only outlet permissions when asked for scope=OUTLET). Arrays are changed in
 * place, so a change shows on the next request. `log` records every request that changes something.
 */
export const staffHandlers = (users: StaffUser[], roles: Role[], outletSlug = 'gulshan') => {
  const userCalls: URLSearchParams[] = [];
  const permissionCalls: URLSearchParams[] = [];
  const log: { method: string; path: string; body: unknown }[] = [];
  const ok = (data: unknown, meta?: unknown, status = 200) =>
    HttpResponse.json({ status, message: 'OK', data, meta }, { status });
  const refuse = (status: number, message: string) => HttpResponse.json({ status, message }, { status });
  const base = `*/api/v1/outlets/${outletSlug}`;

  const handlers = [
    http.get('*/api/v1/permissions', ({ request }) => {
      const params = new URL(request.url).searchParams;
      permissionCalls.push(params);
      return ok(params.get('scope') === 'OUTLET' ? OUTLET_CATALOG : HQ_CATALOG);
    }),

    http.get(`${base}/users`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      userCalls.push(params);
      const search = params.get('search')?.trim().toLowerCase();
      const active = params.get('is_active');
      const limit = Number(params.get('limit') ?? 20);
      const page = Number(params.get('page') ?? 1);
      const matching = users
        .filter((u) => !search || [u.name, u.username, u.email].some((t) => t.toLowerCase().includes(search)))
        .filter((u) => !active || (active === 'yes') === u.is_active);
      return ok(matching.slice((page - 1) * limit, page * limit), {
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(matching.length / limit)),
        totalItems: matching.length,
      });
    }),
    http.post(`${base}/users`, async ({ request }) => {
      const body = (await request.json()) as { name: string; email: string; username: string; role_slugs: string[] };
      log.push({ method: 'POST', path: 'users', body });
      const created = staffUser({
        username: body.username,
        name: body.name,
        email: body.email,
        roles: body.role_slugs.map((slug) => ({ slug, name: roles.find((r) => r.slug === slug)?.name ?? slug })),
      });
      users.push(created);
      return ok(created, undefined, 201);
    }),
    http.patch(`${base}/users/:username`, async ({ params, request }) => {
      const body = (await request.json()) as Partial<StaffUser> & { password?: string };
      log.push({ method: 'PATCH', path: `users/${params.username}`, body });
      const index = users.findIndex((u) => u.username === params.username);
      if (index === -1) return refuse(404, 'User not found');
      // A new password is accepted and never shown back, as on the real server.
      const fields = { ...body };
      delete fields.password;
      users[index] = { ...users[index]!, ...fields };
      return ok(users[index]);
    }),
    http.put(`${base}/users/:username/roles`, async ({ params, request }) => {
      const body = (await request.json()) as { role_slugs: string[] };
      log.push({ method: 'PUT', path: `users/${params.username}/roles`, body });
      const index = users.findIndex((u) => u.username === params.username);
      if (index === -1) return refuse(404, 'User not found');
      users[index] = {
        ...users[index]!,
        roles: body.role_slugs.map((slug) => ({ slug, name: roles.find((r) => r.slug === slug)?.name ?? slug })),
      };
      return ok(users[index]);
    }),

    http.get(`${base}/roles`, () => ok(roles)),
    http.post(`${base}/roles`, async ({ request }) => {
      const body = (await request.json()) as { name: string; permissions: string[] };
      log.push({ method: 'POST', path: 'roles', body });
      if (roles.some((r) => r.name.toLowerCase() === body.name.toLowerCase())) {
        return refuse(409, 'A role with this name already exists');
      }
      const created = outletRole({
        slug: body.name.toLowerCase().replace(/\s+/g, '-'),
        name: body.name,
        permissions: body.permissions,
        user_count: 0,
      });
      roles.push(created);
      return ok(created, undefined, 201);
    }),
    http.patch(`${base}/roles/:slug`, async ({ params, request }) => {
      const body = (await request.json()) as Partial<{ name: string; permissions: string[] }>;
      log.push({ method: 'PATCH', path: `roles/${params.slug}`, body });
      const index = roles.findIndex((r) => r.slug === params.slug);
      if (index === -1) return refuse(404, 'Role not found');
      roles[index] = { ...roles[index]!, ...body };
      return ok(roles[index]);
    }),
    http.delete(`${base}/roles/:slug`, ({ params }) => {
      log.push({ method: 'DELETE', path: `roles/${params.slug}`, body: undefined });
      const index = roles.findIndex((r) => r.slug === params.slug);
      if (index === -1) return refuse(404, 'Role not found');
      if (roles[index]!.user_count > 0) return refuse(409, 'This role is still assigned to users');
      roles.splice(index, 1);
      return HttpResponse.json({ status: 200, message: 'Role deleted' });
    }),
  ];
  return { handlers, userCalls, permissionCalls, log };
};
