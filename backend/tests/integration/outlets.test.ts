import { sequelize } from '../../src/config/database.config';
import { OutletReceiptCounter, Role } from '../../src/models';
import { api } from '../helpers/http';
import {
  bearer,
  createManager,
  createOutlet,
  createOutletWithManager,
  createStaff,
  createSuperAdmin,
  login,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

const setStatus = (token: string, slug: string, status: string) =>
  api()
    .patch(`/api/v1/outlets/${slug}/status`)
    .set(bearer(token))
    .send({ status });

describe('outlets', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;

  beforeAll(async () => {
    admin = await createSuperAdmin();
  });

  describe('POST /outlets', () => {
    it('creates the outlet with a slug, a receipt counter and an Outlet Manager role', async () => {
      const name = `Banani ${uid()}`;
      const code = `b${uid()}`;
      const res = await api()
        .post('/api/v1/outlets')
        .set(bearer(admin.token))
        .send({ name, code })
        .expect(201);

      const outlet = res.body.data;
      expect(outlet.status).toBe('UPCOMING');
      expect(outlet.code).toBe(code.toUpperCase());
      expect(outlet.slug).toMatch(/^banani-[a-f0-9]+$/);

      const counter = await OutletReceiptCounter.findOne({
        include: [{ association: 'outlet', where: { slug: outlet.slug } }],
      });
      expect(counter).not.toBeNull();
      expect(counter?.last_number).toBe(0);

      const roles = await api()
        .get(`/api/v1/outlets/${outlet.slug}/roles`)
        .set(bearer(admin.token))
        .expect(200);
      expect(roles.body.data.length).toBe(1);
      const [manager] = roles.body.data;
      expect(manager.slug).toBe('outlet-manager');
      expect(manager.is_system).toBe(true);
      expect(manager.permissions.length).toBe(10);
    });

    it('can open an outlet directly as ACTIVE', async () => {
      const outlet = await createOutlet(admin.token, 'ACTIVE');
      expect(outlet.status).toBe('ACTIVE');
    });

    it('rejects a duplicate receipt code (409)', async () => {
      const first = await createOutlet(admin.token);
      const res = await api()
        .post('/api/v1/outlets')
        .set(bearer(admin.token))
        .send({ name: `Other ${uid()}`, code: first.code })
        .expect(409);
      expect(res.body.message).toMatch(/code/i);
    });

    it('gives a numbered slug when two different names make the same slug', async () => {
      const id = uid();
      const a = await api()
        .post('/api/v1/outlets')
        .set(bearer(admin.token))
        .send({ name: `Twin ${id}`, code: `A${uid()}` })
        .expect(201);
      const b = await api()
        .post('/api/v1/outlets')
        .set(bearer(admin.token))
        .send({ name: `Twin-${id}`, code: `B${uid()}` })
        .expect(201);
      expect(b.body.data.slug).toBe(`${a.body.data.slug}-2`);
    });

    it('validates name, code and status', async () => {
      const res = await api()
        .post('/api/v1/outlets')
        .set(bearer(admin.token))
        .send({ name: 'x', code: 'no way!', status: 'CLOSED' })
        .expect(400);
      expect(res.body.errors.length).toBe(3);
    });

    it('is HQ only', async () => {
      const { manager } = await createOutletWithManager(admin.token);
      await api()
        .post('/api/v1/outlets')
        .set(bearer(manager.token))
        .send({ name: 'Nope', code: 'NOPE' })
        .expect(403);
      await api()
        .post('/api/v1/outlets')
        .send({ name: 'Nope', code: 'NOPE' })
        .expect(401);
    });
  });

  describe('reading and scope', () => {
    it('lets HQ list outlets, search them and see pagination meta', async () => {
      const outlet = await createOutlet(admin.token);
      const res = await api()
        .get('/api/v1/outlets')
        .query({ search: outlet.code, limit: 5 })
        .set(bearer(admin.token))
        .expect(200);
      expect(res.body.data.length).toBe(1);
      expect(res.body.data[0].slug).toBe(outlet.slug);
      expect(res.body.meta).toEqual({
        currentPage: 1,
        totalPages: 1,
        totalItems: 1,
      });
    });

    it('hides CLOSED outlets unless asked for', async () => {
      const outlet = await createOutlet(admin.token);
      await setStatus(admin.token, outlet.slug, 'CLOSED').expect(200);

      const hidden = await api()
        .get('/api/v1/outlets')
        .query({ search: outlet.code })
        .set(bearer(admin.token))
        .expect(200);
      expect(hidden.body.data.length).toBe(0);

      const shown = await api()
        .get('/api/v1/outlets')
        .query({ search: outlet.code, status: 'all' })
        .set(bearer(admin.token))
        .expect(200);
      expect(shown.body.data.length).toBe(1);
    });

    it('rejects an invalid status filter', async () => {
      await api()
        .get('/api/v1/outlets')
        .query({ status: 'bogus' })
        .set(bearer(admin.token))
        .expect(400);
    });

    it('keeps the outlet list HQ only', async () => {
      const { manager } = await createOutletWithManager(admin.token);
      await api().get('/api/v1/outlets').set(bearer(manager.token)).expect(403);
    });

    it('lets a manager read their own outlet but not another one', async () => {
      const a = await createOutletWithManager(admin.token);
      const b = await createOutletWithManager(admin.token);
      await api()
        .get(`/api/v1/outlets/${a.outlet.slug}`)
        .set(bearer(a.manager.token))
        .expect(200);
      await api()
        .get(`/api/v1/outlets/${b.outlet.slug}`)
        .set(bearer(a.manager.token))
        .expect(403);
    });

    it('lets HQ read any outlet and answers 404 for an unknown slug', async () => {
      const { outlet } = await createOutletWithManager(admin.token);
      await api()
        .get(`/api/v1/outlets/${outlet.slug}`)
        .set(bearer(admin.token))
        .expect(200);
      await api()
        .get('/api/v1/outlets/no-such-outlet')
        .set(bearer(admin.token))
        .expect(404);
    });

    it('rejects a name that is already taken, ignoring upper/lower case', async () => {
      const taken = await createOutlet(admin.token);
      const res = await api()
        .post('/api/v1/outlets')
        .set(bearer(admin.token))
        .send({ name: taken.name.toUpperCase(), code: `n${uid()}` })
        .expect(409);
      expect(res.body.message).toBe('An outlet with this name already exists');
    });

    it('renames an outlet and keeps the slug', async () => {
      const outlet = await createOutlet(admin.token);
      const newName = `Brand New Name ${uid()}`;
      const res = await api()
        .patch(`/api/v1/outlets/${outlet.slug}`)
        .set(bearer(admin.token))
        .send({ name: newName })
        .expect(200);
      expect(res.body.data.name).toBe(newName);
      expect(res.body.data.slug).toBe(outlet.slug);
    });

    it('rejects renaming to the name of another outlet', async () => {
      const first = await createOutlet(admin.token);
      const second = await createOutlet(admin.token);
      const res = await api()
        .patch(`/api/v1/outlets/${second.slug}`)
        .set(bearer(admin.token))
        .send({ name: first.name.toLowerCase() })
        .expect(409);
      expect(res.body.message).toBe('An outlet with this name already exists');
    });

    it('lets an outlet keep its own name or change its letter case', async () => {
      const outlet = await createOutlet(admin.token);
      const res = await api()
        .patch(`/api/v1/outlets/${outlet.slug}`)
        .set(bearer(admin.token))
        .send({ name: outlet.name.toUpperCase() })
        .expect(200);
      expect(res.body.data.name).toBe(outlet.name.toUpperCase());
    });
  });

  describe('status lifecycle', () => {
    it('walks UPCOMING -> ACTIVE -> TEMPORARILY_CLOSED -> ACTIVE -> CLOSED', async () => {
      const outlet = await createOutlet(admin.token);
      for (const status of [
        'ACTIVE',
        'TEMPORARILY_CLOSED',
        'ACTIVE',
        'CLOSED',
      ]) {
        const res = await setStatus(admin.token, outlet.slug, status).expect(
          200
        );
        expect(res.body.data.status).toBe(status);
      }
    });

    it('refuses moves outside the lifecycle (409)', async () => {
      const upcoming = await createOutlet(admin.token);
      await setStatus(admin.token, upcoming.slug, 'TEMPORARILY_CLOSED').expect(
        409
      );
      await setStatus(admin.token, upcoming.slug, 'UPCOMING').expect(409);

      const closed = await createOutlet(admin.token);
      await setStatus(admin.token, closed.slug, 'CLOSED').expect(200);
      await setStatus(admin.token, closed.slug, 'ACTIVE').expect(409);
    });

    it('rejects an unknown status (400)', async () => {
      const outlet = await createOutlet(admin.token);
      await setStatus(admin.token, outlet.slug, 'OPEN').expect(400);
    });

    it('ends every staff session when the outlet closes', async () => {
      const { outlet, manager } = await createOutletWithManager(admin.token);
      const staff = await createStaff(manager.token, outlet.slug);

      await setStatus(admin.token, outlet.slug, 'CLOSED').expect(200);

      await api().get('/api/v1/auth/me').set(bearer(manager.token)).expect(401);
      await api().get('/api/v1/auth/me').set(bearer(staff.token)).expect(401);
      await login(manager.username).expect(403);
    });

    it('is HQ only', async () => {
      const { outlet, manager } = await createOutletWithManager(admin.token);
      await setStatus(manager.token, outlet.slug, 'CLOSED').expect(403);
    });
  });

  describe('managers', () => {
    it('appoints a new manager account and lists them', async () => {
      const outlet = await createOutlet(admin.token, 'ACTIVE');
      const manager = await createManager(admin.token, outlet.slug);

      const res = await api()
        .get(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .expect(200);
      expect(
        res.body.data.map((m: { username: string }) => m.username)
      ).toEqual([manager.username]);
      expect(res.body.data[0].outlet_slug).toBe(outlet.slug);
    });

    it('promotes an existing outlet user to manager (409 if already one)', async () => {
      const { outlet, manager } = await createOutletWithManager(admin.token);
      const staff = await createStaff(manager.token, outlet.slug);

      const res = await api()
        .post(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .send({ existing_username: staff.username })
        .expect(201);
      expect(
        res.body.data.roles.some(
          (r: { slug: string }) => r.slug === 'outlet-manager'
        )
      ).toBeTruthy();

      await api()
        .post(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .send({ existing_username: staff.username })
        .expect(409);
    });

    it('needs exactly one of existing_username or new_user (400)', async () => {
      const { outlet } = await createOutletWithManager(admin.token);
      await api()
        .post(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .send({})
        .expect(400);
      await api()
        .post(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .send({
          existing_username: 'someone',
          new_user: {
            name: 'A B',
            email: 'a@b.co',
            username: 'abc',
            password: 'password123',
          },
        })
        .expect(400);
    });

    it('404s for a user who is not in that outlet', async () => {
      const a = await createOutletWithManager(admin.token);
      const b = await createOutletWithManager(admin.token);
      await api()
        .post(`/api/v1/outlets/${a.outlet.slug}/managers`)
        .set(bearer(admin.token))
        .send({ existing_username: b.manager.username })
        .expect(404);
    });

    it('keeps at least one manager, allows removing when there are two', async () => {
      const { outlet, manager } = await createOutletWithManager(admin.token);
      await api()
        .delete(`/api/v1/outlets/${outlet.slug}/managers/${manager.username}`)
        .set(bearer(admin.token))
        .expect(409);

      const second = await createManager(admin.token, outlet.slug);
      await api()
        .delete(`/api/v1/outlets/${outlet.slug}/managers/${manager.username}`)
        .set(bearer(admin.token))
        .expect(200);

      const left = await api()
        .get(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .expect(200);
      expect(
        left.body.data.map((m: { username: string }) => m.username)
      ).toEqual([second.username]);
    });

    it('refuses new managers for a CLOSED outlet (409)', async () => {
      const { outlet } = await createOutletWithManager(admin.token);
      await setStatus(admin.token, outlet.slug, 'CLOSED').expect(200);
      await api()
        .post(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(admin.token))
        .send({
          new_user: {
            name: 'Late Manager',
            email: `late-${uid()}@test.local`,
            username: `late-${uid()}`,
            password: 'password123',
          },
        })
        .expect(409);
    });

    it('is HQ only: managers cannot appoint managers', async () => {
      const { outlet, manager } = await createOutletWithManager(admin.token);
      await api()
        .post(`/api/v1/outlets/${outlet.slug}/managers`)
        .set(bearer(manager.token))
        .send({ existing_username: manager.username })
        .expect(403);
    });

    it('gives the manager role the outlet permissions through the database', async () => {
      const { outlet } = await createOutletWithManager(admin.token);
      const role = await Role.findOne({
        where: { slug: 'outlet-manager', is_system: true },
        include: [{ association: 'outlet', where: { slug: outlet.slug } }],
      });
      expect(role).toBeTruthy();
    });
  });
});
