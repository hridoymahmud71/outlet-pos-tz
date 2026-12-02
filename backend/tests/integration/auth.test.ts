import { sequelize } from '../../src/config/database.config';
import { api } from '../helpers/http';
import {
  PASSWORD,
  bearer,
  createOutlet,
  createManager,
  createOutletWithManager,
  createStaff,
  createSuperAdmin,
  login,
} from '../helpers/factory';

afterAll(() => sequelize.close());

describe('auth', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
  });

  describe('POST /auth/login', () => {
    it('logs in with a username and returns token, profile and permissions', async () => {
      const res = await login(manager.username).expect(200);
      const { token, expires_at, user, permissions } = res.body.data;
      expect(token).toBeTruthy();
      expect(new Date(expires_at).getTime()).toBeGreaterThan(Date.now());
      expect(user.username).toBe(manager.username);
      expect(user.outlet.slug).toBe(outlet.slug);
      expect(user.roles.map((r: { slug: string }) => r.slug)).toEqual([
        'outlet-manager',
      ]);
      expect(permissions.length).toBe(10);
      expect(permissions).toContain('pos.sell');
      expect(permissions).not.toContain('outlets.manage');
    });

    it('also accepts the email, case-insensitively', async () => {
      await login(manager.email.toUpperCase()).expect(200);
    });

    it('gives HQ users no outlet and every permission', async () => {
      const res = await login(admin.username).expect(200);
      expect(res.body.data.user.outlet).toBe(null);
      expect(res.body.data.permissions.length).toBe(17);
    });

    it('rejects a wrong password and an unknown user with the same answer', async () => {
      const wrong = await login(manager.username, 'not-the-password').expect(
        401
      );
      const unknown = await login('nobody-here').expect(401);
      expect(wrong.body.message).toBe('Invalid credentials');
      expect(unknown.body.message).toBe(wrong.body.message);
    });

    it('validates the body', async () => {
      const res = await api().post('/api/v1/auth/login').send({}).expect(400);
      expect(res.body.message).toBe('Validation error');
      expect(res.body.errors.length).toBe(2);
    });

    it('blocks a disabled account (403)', async () => {
      const staff = await createStaff(manager.token, outlet.slug);
      await api()
        .patch(`/api/v1/outlets/${outlet.slug}/users/${staff.username}`)
        .set(bearer(manager.token))
        .send({ is_active: false })
        .expect(200);
      const res = await login(staff.username).expect(403);
      expect(res.body.message).toBe('Account is disabled');
    });

    it('blocks users of a CLOSED outlet (403)', async () => {
      const closed = await createOutlet(admin.token, 'ACTIVE');
      const closedManager = await createManager(admin.token, closed.slug);
      await api()
        .patch(`/api/v1/outlets/${closed.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'CLOSED' })
        .expect(200);
      const res = await login(closedManager.username).expect(403);
      expect(res.body.message).toBe('This outlet is closed');
    });

    it('still lets staff of a TEMPORARILY_CLOSED outlet log in', async () => {
      const paused = await createOutlet(admin.token, 'ACTIVE');
      const pausedManager = await createManager(admin.token, paused.slug);
      await api()
        .patch(`/api/v1/outlets/${paused.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'TEMPORARILY_CLOSED' })
        .expect(200);
      await login(pausedManager.username).expect(200);
    });
  });

  describe('GET /auth/me', () => {
    it('returns the current user', async () => {
      const res = await api()
        .get('/api/v1/auth/me')
        .set(bearer(manager.token))
        .expect(200);
      expect(res.body.data.user.username).toBe(manager.username);
      expect(res.body.data.permissions.length).toBe(10);
    });

    it('requires a Bearer token', async () => {
      await api().get('/api/v1/auth/me').expect(401);
      await api()
        .get('/api/v1/auth/me')
        .set('Authorization', `Basic ${PASSWORD}`)
        .expect(401);
    });

    it('rejects a garbled or tampered token', async () => {
      await api().get('/api/v1/auth/me').set(bearer('not.a.jwt')).expect(401);
      await api()
        .get('/api/v1/auth/me')
        .set(bearer(`${manager.token}x`))
        .expect(401);
    });
  });

  describe('POST /auth/logout', () => {
    it('revokes the token on the server, other sessions keep working', async () => {
      const first = (await login(manager.username).expect(200)).body.data.token;
      const second = (await login(manager.username).expect(200)).body.data
        .token;

      await api().post('/api/v1/auth/logout').set(bearer(first)).expect(200);

      await api().get('/api/v1/auth/me').set(bearer(first)).expect(401);
      await api().get('/api/v1/auth/me').set(bearer(second)).expect(200);
    });

    it('requires a token', async () => {
      await api().post('/api/v1/auth/logout').expect(401);
    });
  });
});
