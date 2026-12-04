import { sequelize } from '../../src/config/database.config';
import { api } from '../helpers/http';
import {
  bearer,
  createOutletRole,
  createOutletWithManager,
  createStaff,
  createSuperAdmin,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

describe('roles and permissions', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];
  const roles = (slug = outlet.slug) => `/api/v1/outlets/${slug}/roles`;

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
  });

  describe('GET /permissions', () => {
    it('lists the 18 fixed permissions, filtered by scope on request', async () => {
      const all = await api()
        .get('/api/v1/permissions')
        .set(bearer(admin.token))
        .expect(200);
      expect(all.body.data.length).toBe(18);

      const outletOnly = await api()
        .get('/api/v1/permissions')
        .query({ scope: 'OUTLET' })
        .set(bearer(manager.token))
        .expect(200);
      expect(outletOnly.body.data.length).toBe(10);
      expect(
        outletOnly.body.data.every(
          (p: { scope: string }) => p.scope === 'OUTLET'
        )
      ).toBeTruthy();
    });

    it('is closed to staff who manage no roles', async () => {
      const cashier = await createOutletRole(
        manager.token,
        outlet.slug,
        `C ${uid()}`,
        ['pos.sell']
      );
      const staff = await createStaff(manager.token, outlet.slug, [
        cashier.slug,
      ]);
      await api()
        .get('/api/v1/permissions')
        .set(bearer(staff.token))
        .expect(403);
    });
  });

  describe('outlet roles', () => {
    it('lets a manager create the same role name in their own outlet only', async () => {
      const name = `Cashier ${uid()}`;
      const role = await createOutletRole(manager.token, outlet.slug, name, [
        'pos.sell',
        'sales.view',
      ]);
      expect(role.name).toBe(name);
      expect(role.permissions).toEqual(['pos.sell', 'sales.view']);

      // Another outlet may use the very same name independently.
      const other = await createOutletWithManager(admin.token);
      const twin = await createOutletRole(
        other.manager.token,
        other.outlet.slug,
        name,
        ['pos.sell']
      );
      expect(twin.slug).toBe(role.slug);
    });

    it('refuses a name that is already used in the same outlet, whatever its case (409)', async () => {
      const name = `Salesman ${uid()}`;
      await createOutletRole(manager.token, outlet.slug, name, ['pos.sell']);
      for (const repeat of [name, name.toUpperCase(), `  ${name.toLowerCase()} `]) {
        const res = await api()
          .post(`/api/v1/outlets/${outlet.slug}/roles`)
          .set(bearer(manager.token))
          .send({ name: repeat, permissions: ['sales.view'] })
          .expect(409);
        expect(res.body.message).toMatch(/already exists/);
      }
    });

    it('refuses to rename a role to a name that another role of the outlet uses (409)', async () => {
      const first = await createOutletRole(manager.token, outlet.slug, `Closer ${uid()}`, ['pos.sell']);
      const second = await createOutletRole(manager.token, outlet.slug, `Opener ${uid()}`, ['pos.sell']);
      await api()
        .patch(`/api/v1/outlets/${outlet.slug}/roles/${second.slug}`)
        .set(bearer(manager.token))
        .send({ name: first.name.toUpperCase() })
        .expect(409);
      // Keeping its own name (or only changing the case of it) is fine.
      await api()
        .patch(`/api/v1/outlets/${outlet.slug}/roles/${second.slug}`)
        .set(bearer(manager.token))
        .send({ name: second.name.toUpperCase() })
        .expect(200);
    });

    it('lists system roles first, with user counts', async () => {
      const role = await createOutletRole(
        manager.token,
        outlet.slug,
        `Counted ${uid()}`,
        ['pos.sell']
      );
      await createStaff(manager.token, outlet.slug, [role.slug]);
      const res = await api()
        .get(roles())
        .set(bearer(manager.token))
        .expect(200);
      expect(res.body.data[0].slug).toBe('outlet-manager');
      const counted = res.body.data.find(
        (r: { slug: string }) => r.slug === role.slug
      );
      expect(counted.user_count).toBe(1);
    });

    it('rejects HQ permissions, unknown codes and an empty list (400)', async () => {
      const post = (permissions: string[]) =>
        api()
          .post(roles())
          .set(bearer(manager.token))
          .send({ name: `Bad ${uid()}`, permissions });
      const hq = await post(['outlets.manage']).expect(400);
      expect(hq.body.message).toMatch(/outlet permissions/i);
      const unknown = await post(['made.up']).expect(400);
      expect(unknown.body.message).toMatch(/unknown permission/i);
      await post([]).expect(400);
    });

    it('cannot grant permissions the caller does not hold (403)', async () => {
      const lead = await createOutletRole(
        manager.token,
        outlet.slug,
        `Lead ${uid()}`,
        ['outlet.roles.manage', 'pos.sell']
      );
      const leadStaff = await createStaff(manager.token, outlet.slug, [
        lead.slug,
      ]);

      const own = await api()
        .post(roles())
        .set(bearer(leadStaff.token))
        .send({ name: `Within ${uid()}`, permissions: ['pos.sell'] })
        .expect(201);
      expect(own.body.data.permissions).toEqual(['pos.sell']);

      const above = await api()
        .post(roles())
        .set(bearer(leadStaff.token))
        .send({
          name: `Above ${uid()}`,
          permissions: ['pos.sell', 'inventory.manage'],
        })
        .expect(403);
      expect(above.body.message).toMatch(/inventory\.manage/);
    });

    it('cannot change a role that holds permissions the caller lacks (403)', async () => {
      const stock = await createOutletRole(
        manager.token,
        outlet.slug,
        `Stock ${uid()}`,
        ['inventory.manage']
      );
      const lead = await createOutletRole(
        manager.token,
        outlet.slug,
        `Lead2 ${uid()}`,
        ['outlet.roles.manage']
      );
      const leadStaff = await createStaff(manager.token, outlet.slug, [
        lead.slug,
      ]);

      await api()
        .patch(`${roles()}/${stock.slug}`)
        .set(bearer(leadStaff.token))
        .send({ name: 'Renamed' })
        .expect(403);
      await api()
        .delete(`${roles()}/${stock.slug}`)
        .set(bearer(leadStaff.token))
        .expect(403);
    });

    it('renames and replaces permissions', async () => {
      const role = await createOutletRole(
        manager.token,
        outlet.slug,
        `Edit ${uid()}`,
        ['pos.sell']
      );
      const res = await api()
        .patch(`${roles()}/${role.slug}`)
        .set(bearer(manager.token))
        .send({
          name: 'Edited Name',
          permissions: ['sales.view', 'catalog.view'],
        })
        .expect(200);
      expect(res.body.data.name).toBe('Edited Name');
      expect(res.body.data.slug).toBe(role.slug);
      expect(res.body.data.permissions).toEqual(['catalog.view', 'sales.view']);
    });

    it('requires something to change (400)', async () => {
      const role = await createOutletRole(
        manager.token,
        outlet.slug,
        `Empty ${uid()}`,
        ['pos.sell']
      );
      await api()
        .patch(`${roles()}/${role.slug}`)
        .set(bearer(manager.token))
        .send({})
        .expect(400);
    });

    it('never changes or deletes the system Outlet Manager role (403)', async () => {
      await api()
        .patch(`${roles()}/outlet-manager`)
        .set(bearer(manager.token))
        .send({ name: 'Boss' })
        .expect(403);
      await api()
        .delete(`${roles()}/outlet-manager`)
        .set(bearer(admin.token))
        .expect(403);
    });

    it('deletes an unused role (404 afterwards) but not one still assigned (409)', async () => {
      const unused = await createOutletRole(
        manager.token,
        outlet.slug,
        `Unused ${uid()}`,
        ['pos.sell']
      );
      await api()
        .delete(`${roles()}/${unused.slug}`)
        .set(bearer(manager.token))
        .expect(200);
      await api()
        .delete(`${roles()}/${unused.slug}`)
        .set(bearer(manager.token))
        .expect(404);

      const used = await createOutletRole(
        manager.token,
        outlet.slug,
        `Used ${uid()}`,
        ['pos.sell']
      );
      await createStaff(manager.token, outlet.slug, [used.slug]);
      await api()
        .delete(`${roles()}/${used.slug}`)
        .set(bearer(manager.token))
        .expect(409);
    });

    it('keeps outlets apart: 403 on another outlet, 404 for a role of another outlet', async () => {
      const other = await createOutletWithManager(admin.token);
      const mine = await createOutletRole(
        manager.token,
        outlet.slug,
        `Mine ${uid()}`,
        ['pos.sell']
      );

      await api()
        .get(roles(other.outlet.slug))
        .set(bearer(manager.token))
        .expect(403);
      await api()
        .patch(`${roles(other.outlet.slug)}/${mine.slug}`)
        .set(bearer(other.manager.token))
        .send({ name: 'Hijacked' })
        .expect(404);
    });

    it('lets HQ manage roles of any outlet', async () => {
      const role = await createOutletRole(
        admin.token,
        outlet.slug,
        `HQ made ${uid()}`,
        ['pos.sell']
      );
      expect(role.slug).toBeTruthy();
    });
  });

  describe('HQ roles', () => {
    it('lets HQ combine HQ and outlet permissions in one role', async () => {
      const res = await api()
        .post('/api/v1/hq/roles')
        .set(bearer(admin.token))
        .send({
          name: `Area Lead ${uid()}`,
          permissions: ['reports.view_all', 'sales.view'],
        })
        .expect(201);
      expect(res.body.data.scope).toBe('HQ');
      expect(res.body.data.is_system).toBe(false);
    });

    it('lists the system Super Admin role', async () => {
      const res = await api()
        .get('/api/v1/hq/roles')
        .set(bearer(admin.token))
        .expect(200);
      const superAdmin = res.body.data.find(
        (r: { slug: string }) => r.slug === 'super-admin'
      );
      expect(superAdmin.is_system).toBe(true);
      expect(superAdmin.permissions.length).toBe(18);
    });

    it('protects Super Admin from edits and deletion (403)', async () => {
      await api()
        .patch('/api/v1/hq/roles/super-admin')
        .set(bearer(admin.token))
        .send({ name: 'Nobody' })
        .expect(403);
      await api()
        .delete('/api/v1/hq/roles/super-admin')
        .set(bearer(admin.token))
        .expect(403);
    });

    it('is closed to outlet managers', async () => {
      await api()
        .get('/api/v1/hq/roles')
        .set(bearer(manager.token))
        .expect(403);
      await api()
        .post('/api/v1/hq/roles')
        .set(bearer(manager.token))
        .send({ name: 'Sneaky', permissions: ['pos.sell'] })
        .expect(403);
    });

    it('updates and deletes an HQ role', async () => {
      const created = await api()
        .post('/api/v1/hq/roles')
        .set(bearer(admin.token))
        .send({ name: `Temp ${uid()}`, permissions: ['reports.view_all'] })
        .expect(201);
      const slug = created.body.data.slug;
      const updated = await api()
        .patch(`/api/v1/hq/roles/${slug}`)
        .set(bearer(admin.token))
        .send({ permissions: ['reports.view_all', 'audit.view_all'] })
        .expect(200);
      expect(updated.body.data.permissions.length).toBe(2);
      await api()
        .delete(`/api/v1/hq/roles/${slug}`)
        .set(bearer(admin.token))
        .expect(200);
    });
  });
});
