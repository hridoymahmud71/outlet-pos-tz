import { sequelize } from '../../src/config/database.config';
import { api } from '../helpers/http';
import {
  PASSWORD,
  bearer,
  createOutletRole,
  createOutletWithManager,
  createStaff,
  createSuperAdmin,
  login,
  tokenFor,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

describe('users', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];
  let cashier: { slug: string };
  const users = (slug = outlet.slug) => `/api/v1/outlets/${slug}/users`;
  const newUser = (extra: Record<string, unknown> = {}) => {
    const username = `user-${uid()}`;
    return {
      name: 'Some Person',
      email: `${username}@test.local`,
      username,
      password: PASSWORD,
      ...extra,
    };
  };

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
    cashier = await createOutletRole(
      manager.token,
      outlet.slug,
      `Cashier ${uid()}`,
      ['pos.sell', 'sales.view']
    );
  });

  describe('outlet staff', () => {
    it('lets a manager create staff with a role; the user belongs to that outlet', async () => {
      const body = newUser({ role_slugs: [cashier.slug] });
      const res = await api()
        .post(users())
        .set(bearer(manager.token))
        .send(body)
        .expect(201);
      expect(res.body.data.username).toBe(body.username);
      expect(res.body.data.outlet_slug).toBe(outlet.slug);
      expect(res.body.data.is_active).toBe(true);
      expect(res.body.data.roles.map((r: { slug: string }) => r.slug)).toEqual([
        cashier.slug,
      ]);
      expect(res.body.data.password_hash).toBe(undefined);

      const me = await api()
        .get('/api/v1/auth/me')
        .set(bearer(await tokenFor(body.username)))
        .expect(200);
      expect(me.body.data.permissions).toEqual(['pos.sell', 'sales.view']);
    });

    it('normalises username and email to lowercase', async () => {
      const username = `Mixed-${uid()}`;
      const res = await api()
        .post(users())
        .set(bearer(manager.token))
        .send({
          name: 'Mixed Case',
          email: `${username}@Test.Local`,
          username,
          password: PASSWORD,
        })
        .expect(201);
      expect(res.body.data.username).toBe(username.toLowerCase());
      expect(res.body.data.email).toBe(`${username}@test.local`.toLowerCase());
    });

    it('rejects duplicate usernames and emails across the whole system (409)', async () => {
      const first = newUser();
      await api()
        .post(users())
        .set(bearer(manager.token))
        .send(first)
        .expect(201);

      const sameUsername = await api()
        .post(users())
        .set(bearer(manager.token))
        .send(newUser({ username: first.username }))
        .expect(409);
      expect(sameUsername.body.message).toMatch(/username/i);

      const sameEmail = await api()
        .post(users())
        .set(bearer(manager.token))
        .send(newUser({ email: first.email }))
        .expect(409);
      expect(sameEmail.body.message).toMatch(/email/i);

      // Another outlet cannot reuse the username either.
      const other = await createOutletWithManager(admin.token);
      await api()
        .post(users(other.outlet.slug))
        .set(bearer(other.manager.token))
        .send(newUser({ username: first.username }))
        .expect(409);
    });

    it('validates name, email, username and password (400)', async () => {
      const res = await api()
        .post(users())
        .set(bearer(manager.token))
        .send({ name: 'x', email: 'nope', username: 'A!', password: '123' })
        .expect(400);
      expect(res.body.errors.length).toBe(4);
    });

    it('rejects unknown roles and roles of another outlet (400)', async () => {
      const other = await createOutletWithManager(admin.token);
      const foreign = await createOutletRole(
        other.manager.token,
        other.outlet.slug,
        `F ${uid()}`,
        ['pos.sell']
      );
      await api()
        .post(users())
        .set(bearer(manager.token))
        .send(newUser({ role_slugs: ['does-not-exist'] }))
        .expect(400);
      await api()
        .post(users())
        .set(bearer(manager.token))
        .send(newUser({ role_slugs: [foreign.slug] }))
        .expect(400);
    });

    it('refuses to hand out the system Outlet Manager role here (403)', async () => {
      const res = await api()
        .post(users())
        .set(bearer(manager.token))
        .send(newUser({ role_slugs: ['outlet-manager'] }))
        .expect(403);
      expect(res.body.message).toMatch(/managers endpoint/i);
    });

    it('lists staff with search, is_active filter and pagination', async () => {
      const target = newUser({ name: `Findable ${uid()}` });
      await api()
        .post(users())
        .set(bearer(manager.token))
        .send(target)
        .expect(201);

      const found = await api()
        .get(users())
        .query({ search: target.name })
        .set(bearer(manager.token))
        .expect(200);
      expect(found.body.data.length).toBe(1);
      expect(found.body.data[0].username).toBe(target.username);

      const page = await api()
        .get(users())
        .query({ limit: 1 })
        .set(bearer(manager.token))
        .expect(200);
      expect(page.body.data.length).toBe(1);
      expect(page.body.meta.totalItems).toBeGreaterThanOrEqual(2);
      expect(page.body.meta.totalPages).toBeGreaterThanOrEqual(2);

      const inactive = await api()
        .get(users())
        .query({ is_active: 'no', search: target.name })
        .set(bearer(manager.token))
        .expect(200);
      expect(inactive.body.data.length).toBe(0);
    });

    it('keeps outlets apart (403) and 404s for unknown users', async () => {
      const other = await createOutletWithManager(admin.token);
      await api()
        .get(users(other.outlet.slug))
        .set(bearer(manager.token))
        .expect(403);

      const staff = await createStaff(manager.token, outlet.slug);
      await api()
        .get(`${users(other.outlet.slug)}/${staff.username}`)
        .set(bearer(other.manager.token))
        .expect(404);
      await api()
        .get(`${users()}/nobody-here`)
        .set(bearer(manager.token))
        .expect(404);
    });

    it('needs outlet.users.manage: a cashier cannot list staff (403)', async () => {
      const staff = await createStaff(manager.token, outlet.slug, [
        cashier.slug,
      ]);
      await api().get(users()).set(bearer(staff.token)).expect(403);
      await api().get(users()).expect(401);
    });
  });

  describe('updating users', () => {
    it('changes name and email, and 409s on a taken email', async () => {
      const staff = await createStaff(manager.token, outlet.slug);
      const other = await createStaff(manager.token, outlet.slug);

      const res = await api()
        .patch(`${users()}/${staff.username}`)
        .set(bearer(manager.token))
        .send({ name: 'Renamed Person' })
        .expect(200);
      expect(res.body.data.name).toBe('Renamed Person');

      await api()
        .patch(`${users()}/${staff.username}`)
        .set(bearer(manager.token))
        .send({ email: other.email })
        .expect(409);
      await api()
        .patch(`${users()}/${staff.username}`)
        .set(bearer(manager.token))
        .send({})
        .expect(400);
    });

    it('disabling a user ends their sessions and blocks login', async () => {
      const staff = await createStaff(manager.token, outlet.slug);
      await api().get('/api/v1/auth/me').set(bearer(staff.token)).expect(200);

      await api()
        .patch(`${users()}/${staff.username}`)
        .set(bearer(manager.token))
        .send({ is_active: false })
        .expect(200);

      await api().get('/api/v1/auth/me').set(bearer(staff.token)).expect(401);
      await login(staff.username).expect(403);

      await api()
        .patch(`${users()}/${staff.username}`)
        .set(bearer(manager.token))
        .send({ is_active: true })
        .expect(200);
      await login(staff.username).expect(200);
    });

    it('a password reset ends old sessions and the new password works', async () => {
      const staff = await createStaff(manager.token, outlet.slug);
      await api()
        .patch(`${users()}/${staff.username}`)
        .set(bearer(manager.token))
        .send({ password: 'BrandNewPass1' })
        .expect(200);

      await api().get('/api/v1/auth/me').set(bearer(staff.token)).expect(401);
      await login(staff.username).expect(401);
      await login(staff.username, 'BrandNewPass1').expect(200);
    });

    it('nobody can deactivate themselves', async () => {
      const res = await api()
        .patch(`${users()}/${manager.username}`)
        .set(bearer(manager.token))
        .send({ is_active: false })
        .expect(400);
      expect(res.body.message).toMatch(/own account/i);
    });

    it('cannot manage a user who holds permissions the caller lacks (403)', async () => {
      const lead = await createOutletRole(
        manager.token,
        outlet.slug,
        `Lead ${uid()}`,
        ['outlet.users.manage', 'pos.sell']
      );
      const leadStaff = await createStaff(manager.token, outlet.slug, [
        lead.slug,
      ]);

      await api()
        .patch(`${users()}/${manager.username}`)
        .set(bearer(leadStaff.token))
        .send({ name: 'Taken Over' })
        .expect(403);
      await api()
        .patch(`${users()}/${manager.username}`)
        .set(bearer(leadStaff.token))
        .send({ password: 'HijackedPass1' })
        .expect(403);
      await login(manager.username).expect(200);
    });
  });

  describe('roles of a user', () => {
    it('replaces roles and removes the old one', async () => {
      const other = await createOutletRole(
        manager.token,
        outlet.slug,
        `Other ${uid()}`,
        ['catalog.view']
      );
      const staff = await createStaff(manager.token, outlet.slug, [
        cashier.slug,
      ]);

      const res = await api()
        .put(`${users()}/${staff.username}/roles`)
        .set(bearer(manager.token))
        .send({ role_slugs: [other.slug] })
        .expect(200);
      expect(res.body.data.roles.map((r: { slug: string }) => r.slug)).toEqual([
        other.slug,
      ]);

      const cleared = await api()
        .put(`${users()}/${staff.username}/roles`)
        .set(bearer(manager.token))
        .send({ role_slugs: [] })
        .expect(200);
      expect(cleared.body.data.roles).toEqual([]);
    });

    it('lets one outlet have a Cashier and another a Salesman with the same access', async () => {
      const other = await createOutletWithManager(admin.token);
      const salesman = await createOutletRole(
        other.manager.token,
        other.outlet.slug,
        'Salesman',
        ['pos.sell', 'sales.view']
      );
      const staff = await createStaff(other.manager.token, other.outlet.slug, [
        salesman.slug,
      ]);
      const cashierStaff = await createStaff(manager.token, outlet.slug, [
        cashier.slug,
      ]);

      const a = await api()
        .get('/api/v1/auth/me')
        .set(bearer(staff.token))
        .expect(200);
      const b = await api()
        .get('/api/v1/auth/me')
        .set(bearer(cashierStaff.token))
        .expect(200);
      expect(a.body.data.permissions).toEqual(b.body.data.permissions);
    });

    it('keeps the Outlet Manager role when HQ replaces roles', async () => {
      const second = await createStaff(manager.token, outlet.slug);
      await api()
        .post(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .send({ existing_username: second.username })
        .expect(201);

      const res = await api()
        .put(`${users()}/${second.username}/roles`)
        .set(bearer(admin.token))
        .send({ role_slugs: [cashier.slug] })
        .expect(200);
      const slugs = res.body.data.roles
        .map((r: { slug: string }) => r.slug)
        .sort();
      expect(slugs).toEqual([cashier.slug, 'outlet-manager'].sort());
    });

    it('cannot grant the system role this way (403) or unknown roles (400)', async () => {
      const staff = await createStaff(manager.token, outlet.slug);
      await api()
        .put(`${users()}/${staff.username}/roles`)
        .set(bearer(manager.token))
        .send({ role_slugs: ['outlet-manager'] })
        .expect(403);
      await api()
        .put(`${users()}/${staff.username}/roles`)
        .set(bearer(manager.token))
        .send({ role_slugs: ['ghost'] })
        .expect(400);
    });

    it('cannot assign a role holding permissions the caller lacks (403)', async () => {
      const stock = await createOutletRole(
        manager.token,
        outlet.slug,
        `Stock ${uid()}`,
        ['inventory.manage']
      );
      const lead = await createOutletRole(
        manager.token,
        outlet.slug,
        `Lead ${uid()}`,
        ['outlet.users.manage']
      );
      const leadStaff = await createStaff(manager.token, outlet.slug, [
        lead.slug,
      ]);
      const target = await createStaff(manager.token, outlet.slug);

      const res = await api()
        .put(`${users()}/${target.username}/roles`)
        .set(bearer(leadStaff.token))
        .send({ role_slugs: [stock.slug] })
        .expect(403);
      expect(res.body.message).toMatch(/permissions you do not hold/i);
    });

    it('nobody can change their own roles (403)', async () => {
      await api()
        .put(`${users()}/${manager.username}/roles`)
        .set(bearer(manager.token))
        .send({ role_slugs: [] })
        .expect(403);
    });
  });

  describe('HQ users', () => {
    it('creates an HQ user with an HQ role and no outlet', async () => {
      const role = await api()
        .post('/api/v1/hq/roles')
        .set(bearer(admin.token))
        .send({
          name: `Merch ${uid()}`,
          permissions: ['catalog.manage', 'catalog.assign'],
        })
        .expect(201);
      const body = newUser({ role_slugs: [role.body.data.slug] });
      const res = await api()
        .post('/api/v1/hq/users')
        .set(bearer(admin.token))
        .send(body)
        .expect(201);
      expect(res.body.data.outlet_slug).toBe(null);

      const me = await api()
        .get('/api/v1/auth/me')
        .set(bearer(await tokenFor(body.username)))
        .expect(200);
      expect(me.body.data.user.outlet).toBe(null);
      expect(me.body.data.permissions).toEqual([
        'catalog.assign',
        'catalog.manage',
      ]);
    });

    it('does not mix HQ and outlet people: outlet roles are unknown to HQ users', async () => {
      await api()
        .post('/api/v1/hq/users')
        .set(bearer(admin.token))
        .send(newUser({ role_slugs: [cashier.slug] }))
        .expect(400);
    });

    it('does not show outlet staff in the HQ list', async () => {
      const staff = await createStaff(manager.token, outlet.slug);
      const res = await api()
        .get('/api/v1/hq/users')
        .query({ search: staff.username })
        .set(bearer(admin.token))
        .expect(200);
      expect(res.body.data.length).toBe(0);
      await api()
        .get(`/api/v1/hq/users/${staff.username}`)
        .set(bearer(admin.token))
        .expect(404);
    });

    it('is closed to outlet managers and HQ users without hq.users.manage', async () => {
      await api()
        .get('/api/v1/hq/users')
        .set(bearer(manager.token))
        .expect(403);

      const role = await api()
        .post('/api/v1/hq/roles')
        .set(bearer(admin.token))
        .send({ name: `Reports ${uid()}`, permissions: ['reports.view_all'] })
        .expect(201);
      const hq = newUser({ role_slugs: [role.body.data.slug] });
      await api()
        .post('/api/v1/hq/users')
        .set(bearer(admin.token))
        .send(hq)
        .expect(201);
      await api()
        .get('/api/v1/hq/users')
        .set(bearer(await tokenFor(hq.username)))
        .expect(403);
    });

    it('only a holder of every permission can hand out Super Admin', async () => {
      const role = await api()
        .post('/api/v1/hq/roles')
        .set(bearer(admin.token))
        .send({ name: `Users ${uid()}`, permissions: ['hq.users.manage'] })
        .expect(201);
      const hrBody = newUser({ role_slugs: [role.body.data.slug] });
      await api()
        .post('/api/v1/hq/users')
        .set(bearer(admin.token))
        .send(hrBody)
        .expect(201);
      const hrToken = await tokenFor(hrBody.username);

      const target = newUser();
      await api()
        .post('/api/v1/hq/users')
        .set(bearer(admin.token))
        .send(target)
        .expect(201);

      await api()
        .put(`/api/v1/hq/users/${target.username}/roles`)
        .set(bearer(hrToken))
        .send({ role_slugs: ['super-admin'] })
        .expect(403);
      await api()
        .put(`/api/v1/hq/users/${target.username}/roles`)
        .set(bearer(admin.token))
        .send({ role_slugs: ['super-admin'] })
        .expect(200);
    });
  });
});
