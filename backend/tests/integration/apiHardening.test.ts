import express from 'express';
import request from 'supertest';
import { sequelize } from '../../src/config/database.config';
import {
  createLimiter,
  skipHealthCheck,
  skipSafeMethods,
} from '../../src/middlewares/rateLimiter.middleware';
import { containsPattern, escapeLike } from '../../src/utils/like.utils';
import { api } from '../helpers/http';
import { bearer, createOutletWithManager, createSuperAdmin, uid } from '../helpers/factory';

afterAll(() => sequelize.close());

describe('request ids', () => {
  it('gives every response an id and keeps a plain one the caller sent', async () => {
    const generated = await api().get('/api/v1/health').expect(200);
    expect(generated.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);

    const own = await api().get('/api/v1/health').set('X-Request-Id', 'client-trace-0001').expect(200);
    expect(own.headers['x-request-id']).toBe('client-trace-0001');
  });

  it('replaces an id that could forge a log line', async () => {
    const res = await api().get('/api/v1/health').set('X-Request-Id', 'x"},{"status":200').expect(200);
    expect(res.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('also sets the id on error responses', async () => {
    const res = await api().get('/api/v1/nope').expect(404);
    expect(res.headers['x-request-id']).toBeTruthy();
  });
});

describe('rate limiting', () => {
  const appWith = (limiter: ReturnType<typeof createLimiter>) => {
    const app = express();
    app.use(limiter);
    app.all('/thing', (_req, res) => res.json({ ok: true }));
    app.get('/api/v1/health', (_req, res) => res.json({ ok: true }));
    return app;
  };

  it('answers 429 in the usual envelope once the budget is spent, with the standard headers', async () => {
    const app = appWith(
      createLimiter({ windowMs: 60_000, limit: 2, message: 'Slow down.', enforceInTest: true })
    );
    await request(app).get('/thing').expect(200);
    await request(app).get('/thing').expect(200);
    const res = await request(app).get('/thing').expect(429);
    expect(res.body).toEqual({ status: 429, message: 'Slow down.' });
    expect(res.headers['ratelimit-limit']).toBe('2');
    expect(res.headers['retry-after']).toBeTruthy();
  });

  it('leaves reads alone when it is a write limit', async () => {
    const app = appWith(
      createLimiter({
        windowMs: 60_000,
        limit: 1,
        message: 'Too many changes.',
        skip: skipSafeMethods,
        enforceInTest: true,
      })
    );
    await request(app).get('/thing').expect(200);
    await request(app).get('/thing').expect(200);
    await request(app).post('/thing').expect(200);
    await request(app).post('/thing').expect(429);
  });

  it('never counts the health check', async () => {
    const app = appWith(
      createLimiter({ windowMs: 60_000, limit: 1, message: 'No.', skip: skipHealthCheck, enforceInTest: true })
    );
    for (let i = 0; i < 4; i += 1) await request(app).get('/api/v1/health').expect(200);
  });

  it('is switched off for the other tests', async () => {
    for (let i = 0; i < 5; i += 1) await api().get('/api/v1/health').expect(200);
  });
});

describe('search wildcards', () => {
  it('escapes %, _ and the backslash', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\');
    expect(containsPattern('a_b')).toBe('%a\\_b%');
  });

  it('treats a typed % as a plain character, not "match everything"', async () => {
    const admin = await createSuperAdmin();
    const { outlet } = await createOutletWithManager(admin.token);
    const sku = `wc-${uid()}`;
    const created = await api()
      .post('/api/v1/products')
      .set(bearer(admin.token))
      .send({ name: `Tee ${uid()}`, sku, category: 'Tees', base_price: '500.00', status: 'ACTIVE' })
      .expect(201);
    await api()
      .put(`/api/v1/outlets/${outlet.slug}/products/${created.body.data.slug}`)
      .set(bearer(admin.token))
      .send({})
      .expect(201);

    const list = (search: string) =>
      api().get(`/api/v1/outlets/${outlet.slug}/inventory`).set(bearer(admin.token)).query({ search });

    expect((await list('%').expect(200)).body.data).toHaveLength(0);
    expect((await list('_').expect(200)).body.data).toHaveLength(0);
    expect((await list(sku).expect(200)).body.data).toHaveLength(1);
    // The same search on the catalog list.
    const catalog = await api().get('/api/v1/products').set(bearer(admin.token)).query({ search: '%' }).expect(200);
    expect(catalog.body.data).toHaveLength(0);
  });
});
