import { randomBytes } from 'node:crypto';
import { Role, User, UserRole } from '../../src/models';
import { hashPassword } from '../../src/utils/password.utils';
import { api } from './http';

export const PASSWORD = 'Passw0rd!123';

/** Short random suffix so every test file creates its own, non-colliding data. */
export const uid = () => randomBytes(4).toString('hex');

/** Fails the test with the response body in the message, which Jest alone would not show. */
export const expectStatus = (
  res: { status: number; body: unknown },
  status: number,
  label = 'request'
) => {
  if (res.status !== status) {
    throw new Error(
      `${label}: expected ${status}, got ${res.status}: ${JSON.stringify(res.body)}`
    );
  }
};

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

export const login = (identifier: string, password = PASSWORD) =>
  api().post('/api/v1/auth/login').send({ identifier, password });

export const tokenFor = async (identifier: string, password = PASSWORD) => {
  const res = await login(identifier, password);
  expectStatus(res, 200, `login ${identifier}`);
  return res.body.data.token as string;
};

/** An HQ user holding the Super Admin role (created straight in the database). */
export const createSuperAdmin = async () => {
  const username = `admin-${uid()}`;
  const user = await User.create({
    name: 'Test Admin',
    email: `${username}@test.local`,
    username,
    password_hash: await hashPassword(PASSWORD),
    outlet_id: null,
  } as never);
  const role = await Role.findOne({
    where: { slug: 'super-admin', outlet_id: null },
  });
  if (!role) throw new Error('Super Admin role must exist (migration 006)');
  await UserRole.create({
    user_id: user.id,
    role_id: role.id,
    assigned_by: null,
  } as never);
  return { username, token: await tokenFor(username) };
};

export interface TestOutlet {
  slug: string;
  code: string;
  name: string;
}

export const createOutlet = async (
  adminToken: string,
  status?: 'UPCOMING' | 'ACTIVE'
) => {
  const name = `Test Outlet ${uid()}`;
  const code = `T${uid().toUpperCase()}`;
  const res = await api()
    .post('/api/v1/outlets')
    .set(bearer(adminToken))
    .send({ name, code, ...(status ? { status } : {}) });
  expectStatus(res, 201, 'create');
  return res.body.data as TestOutlet & { status: string };
};

export interface TestUser {
  username: string;
  email: string;
  token: string;
}

/** HQ appoints a brand new manager for the outlet. */
export const createManager = async (
  adminToken: string,
  outletSlug: string
): Promise<TestUser> => {
  const username = `mgr-${uid()}`;
  const email = `${username}@test.local`;
  const res = await api()
    .post(`/api/v1/outlets/${outletSlug}/managers`)
    .set(bearer(adminToken))
    .send({
      new_user: { name: 'Test Manager', email, username, password: PASSWORD },
    });
  expectStatus(res, 201, 'create');
  return { username, email, token: await tokenFor(username) };
};

export const createOutletRole = async (
  token: string,
  outletSlug: string,
  name: string,
  permissions: string[]
) => {
  const res = await api()
    .post(`/api/v1/outlets/${outletSlug}/roles`)
    .set(bearer(token))
    .send({ name, permissions });
  expectStatus(res, 201, 'create');
  return res.body.data as { slug: string; name: string; permissions: string[] };
};

/** A staff member created by `actorToken` in the outlet, with the given roles. */
export const createStaff = async (
  actorToken: string,
  outletSlug: string,
  roleSlugs: string[] = []
): Promise<TestUser> => {
  const username = `staff-${uid()}`;
  const email = `${username}@test.local`;
  const res = await api()
    .post(`/api/v1/outlets/${outletSlug}/users`)
    .set(bearer(actorToken))
    .send({
      name: 'Test Staff',
      email,
      username,
      password: PASSWORD,
      role_slugs: roleSlugs,
    });
  expectStatus(res, 201, 'create');
  return { username, email, token: await tokenFor(username) };
};

/** Outlet + manager in one go, the usual starting point of a test. */
export const createOutletWithManager = async (adminToken: string) => {
  const outlet = await createOutlet(adminToken, 'ACTIVE');
  const manager = await createManager(adminToken, outlet.slug);
  return { outlet, manager };
};
