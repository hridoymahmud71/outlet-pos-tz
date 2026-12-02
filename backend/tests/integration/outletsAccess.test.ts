import { sequelize } from '../../src/config/database.config';
import { api } from '../helpers/http';
import {
  PASSWORD,
  bearer,
  createOutletRole,
  createOutletWithManager,
  createStaff,
  createSuperAdmin,
  tokenFor,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

describe('outlets.access: working inside an outlet from head office', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];

  /** An HQ user holding a new HQ role with exactly these permissions. */
  const hqUserWith = async (permissions: string[]) => {
    const roleName = `Role ${uid()}`;
    const role = await api()
      .post('/api/v1/hq/roles')
      .set(bearer(admin.token))
      .send({ name: roleName, permissions })
      .expect(201);
    const username = `hq-${uid()}`;
    await api()
      .post('/api/v1/hq/users')
      .set(bearer(admin.token))
      .send({
        name: 'HQ Person',
        email: `${username}@test.local`,
        username,
        password: PASSWORD,
        role_slugs: [role.body.data.slug],
      })
      .expect(201);
    return { username, roleSlug: role.body.data.slug as string, token: await tokenFor(username) };
  };

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
  });

  const inventory = (token: string) =>
    api().get(`/api/v1/outlets/${outlet.slug}/inventory`).set(bearer(token));

  it('is in the catalog and Super Admin holds it from the start', async () => {
    const catalog = await api().get('/api/v1/permissions').set(bearer(admin.token)).expect(200);
    const entry = catalog.body.data.find((p: { code: string }) => p.code === 'outlets.access');
    expect(entry).toMatchObject({ scope: 'HQ' });
    const roles = await api().get('/api/v1/hq/roles').set(bearer(admin.token)).expect(200);
    const superAdmin = roles.body.data.find((r: { slug: string }) => r.slug === 'super-admin');
    expect(superAdmin.permissions).toContain('outlets.access');
    await inventory(admin.token).expect(200);
  });

  it('keeps an HQ user with only outlet permissions out of an outlet, and says why', async () => {
    const auditor = await hqUserWith(['inventory.view', 'sales.view']);
    const res = await inventory(auditor.token).expect(403);
    expect(res.body.message).toBe('You need permission to enter outlets');
    await api()
      .get(`/api/v1/outlets/${outlet.slug}/sales`)
      .set(bearer(auditor.token))
      .expect(403);
  });

  it('lets the same user in once outlets.access is added, but only for what their other permissions allow', async () => {
    const auditor = await hqUserWith(['inventory.view', 'sales.view']);
    await inventory(auditor.token).expect(403);

    await api()
      .patch(`/api/v1/hq/roles/${auditor.roleSlug}`)
      .set(bearer(admin.token))
      .send({ permissions: ['inventory.view', 'sales.view', 'outlets.access'] })
      .expect(200);
    // The permission cache is evicted by the role change, so the next request sees it.
    await inventory(auditor.token).expect(200);
    await api().get(`/api/v1/outlets/${outlet.slug}/sales`).set(bearer(auditor.token)).expect(200);

    // Access is not a master key: selling and voiding still need their own permissions.
    const sell = await api()
      .post(`/api/v1/outlets/${outlet.slug}/sales`)
      .set(bearer(auditor.token))
      .set('Idempotency-Key', crypto.randomUUID())
      .send({ payment_method: 'CASH', items: [{ product_slug: 'nothing', quantity: 1 }] })
      .expect(403);
    expect(sell.body.message).toBe('Insufficient permissions');
  });

  it('does not make outlets.access alone enough to do anything inside an outlet', async () => {
    const visitor = await hqUserWith(['outlets.access']);
    const res = await inventory(visitor.token).expect(403);
    expect(res.body.message).toBe('Insufficient permissions');
  });

  it('does not slow down HQ work that an HQ permission already allows', async () => {
    const merchandiser = await hqUserWith(['catalog.assign']);
    await api()
      .get(`/api/v1/outlets/${outlet.slug}/products`)
      .set(bearer(merchandiser.token))
      .expect(200);

    const reports = await hqUserWith(['reports.view_all']);
    await api()
      .get(`/api/v1/outlets/${outlet.slug}/reports/summary`)
      .set(bearer(reports.token))
      .expect(200);
  });

  it('never asks outlet staff for it', async () => {
    const role = await createOutletRole(manager.token, outlet.slug, `Viewer ${uid()}`, ['inventory.view']);
    const staff = await createStaff(manager.token, outlet.slug, [role.slug]);
    await inventory(staff.token).expect(200);
    await inventory(manager.token).expect(200);
  });
});
