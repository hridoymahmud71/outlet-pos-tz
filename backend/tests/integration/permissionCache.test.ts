import { sequelize } from '../../src/config/database.config';
import { eventBus } from '../../src/events/eventBus';
import { authRepository } from '../../src/modules/auth/auth.repository';
import { clearPermissionCache } from '../../src/modules/auth/auth.service';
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

describe('permission cache', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];

  const inventory = (token: string) =>
    api().get(`/api/v1/outlets/${outlet.slug}/inventory`).set(bearer(token));
  const auditLog = (token: string) =>
    api().get(`/api/v1/outlets/${outlet.slug}/audit-logs`).set(bearer(token));
  const settle = () => eventBus.idle();
  /** A staff member holding one new role with the given permissions. */
  const staffWith = async (permissions: string[]) => {
    const role = await createOutletRole(manager.token, outlet.slug, `R ${uid()}`, permissions);
    const staff = await createStaff(manager.token, outlet.slug, [role.slug]);
    return { role, staff };
  };

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
  });

  it('loads permissions once and reuses them for later requests', async () => {
    const { staff } = await staffWith(['inventory.view']);
    clearPermissionCache();
    const spy = jest.spyOn(authRepository, 'getPermissionCodes');
    spy.mockClear();
    await inventory(staff.token).expect(200);
    await inventory(staff.token).expect(200);
    await inventory(staff.token).expect(200);
    expect(spy).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });

  it('keeps users apart', async () => {
    const one = await staffWith(['inventory.view']);
    const two = await staffWith(['sales.view']);
    await inventory(one.staff.token).expect(200);
    await inventory(two.staff.token).expect(403);
    await inventory(one.staff.token).expect(200);
    await inventory(two.staff.token).expect(403);
  });

  it('applies a removed permission at once, even though it was cached', async () => {
    const { role, staff } = await staffWith(['inventory.view']);
    await inventory(staff.token).expect(200); // now cached

    await api()
      .patch(`/api/v1/outlets/${outlet.slug}/roles/${role.slug}`)
      .set(bearer(manager.token))
      .send({ permissions: ['sales.view'] })
      .expect(200);
    await inventory(staff.token).expect(403);

    await api()
      .patch(`/api/v1/outlets/${outlet.slug}/roles/${role.slug}`)
      .set(bearer(manager.token))
      .send({ permissions: ['sales.view', 'inventory.view'] })
      .expect(200);
    await inventory(staff.token).expect(200);
  });

  it('applies a changed role list at once', async () => {
    const { staff } = await staffWith(['inventory.view']);
    await inventory(staff.token).expect(200);
    await api()
      .put(`/api/v1/outlets/${outlet.slug}/users/${staff.username}/roles`)
      .set(bearer(manager.token))
      .send({ role_slugs: [] })
      .expect(200);
    await inventory(staff.token).expect(403);
  });

  it('applies an appointed or removed manager at once', async () => {
    const plain = await createStaff(manager.token, outlet.slug, []);
    await auditLog(plain.token).expect(403); // cached: no permissions
    await api()
      .post(`/api/v1/outlets/${outlet.slug}/managers`)
      .set(bearer(admin.token))
      .send({ existing_username: plain.username })
      .expect(201);
    await auditLog(plain.token).expect(200);

    await api()
      .delete(`/api/v1/outlets/${outlet.slug}/managers/${plain.username}`)
      .set(bearer(admin.token))
      .expect(200);
    await auditLog(plain.token).expect(403);
  });

  it('still stops a deactivated user right away', async () => {
    const { staff } = await staffWith(['inventory.view']);
    await inventory(staff.token).expect(200);
    await api()
      .patch(`/api/v1/outlets/${outlet.slug}/users/${staff.username}`)
      .set(bearer(manager.token))
      .send({ is_active: false })
      .expect(200);
    await inventory(staff.token).expect(401);
  });

  it('does not store an answer that was loaded before a change', async () => {
    const { staff } = await staffWith(['inventory.view']);
    clearPermissionCache();
    const real = authRepository.getPermissionCodes.bind(authRepository);
    let release: () => void = () => undefined;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const spy = jest
      .spyOn(authRepository, 'getPermissionCodes')
      .mockImplementationOnce(async (userId: number) => {
        const codes = await real(userId); // read the old answer ...
        await gate; // ... then wait while a change happens
        return codes;
      });

    const slow = inventory(staff.token).then((res) => res);
    while (spy.mock.calls.length === 0) await new Promise((r) => setTimeout(r, 5));
    clearPermissionCache(); // the change lands while the old answer is still loading
    release();
    expect((await slow).status).toBe(200);

    spy.mockClear();
    await inventory(staff.token).expect(200);
    expect(spy).toHaveBeenCalledTimes(1); // the stale answer was not kept
    spy.mockRestore();
    await settle();
  });
});
