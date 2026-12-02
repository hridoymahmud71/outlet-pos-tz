import { randomUUID } from 'crypto';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../src/config/database.config';
import { eventBus } from '../../src/events/eventBus';
import { Outlet } from '../../src/models';
import { reportsRepository } from '../../src/modules/reports/reports.repository';
import { businessDay } from '../../src/utils/date.utils';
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

type Ctx = Awaited<ReturnType<typeof createOutletWithManager>>;

/** Awaits a response and checks its status, showing the body if it is wrong. */
const status = async (pending: Promise<{ status: number; body: unknown }>, code: number) => {
  const res = await pending;
  expect({ status: res.status, body: res.status === code ? undefined : res.body }).toEqual({
    status: code,
    body: undefined,
  });
  return res as Awaited<typeof pending> & { body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any
};

describe('reports', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let a: Ctx;
  let b: Ctx;
  let idle: Ctx;
  const products: Record<string, string> = {};

  const makeProduct = async (label: string, price: string, ctxs: Ctx[], stock = 100) => {
    const created = await api()
      .post('/api/v1/products')
      .set(bearer(admin.token))
      .send({
        name: `${label} ${uid()}`,
        sku: `rp-${uid()}`,
        category: 'Report',
        base_price: price,
        status: 'ACTIVE',
      })
      .expect(201);
    const slug = created.body.data.slug as string;
    for (const ctx of ctxs) {
      await api()
        .put(`/api/v1/outlets/${ctx.outlet.slug}/products/${slug}`)
        .set(bearer(admin.token))
        .send({})
        .expect(201);
      await api()
        .patch(`/api/v1/outlets/${ctx.outlet.slug}/inventory/${slug}`)
        .set(bearer(admin.token))
        .send({ change: stock })
        .expect(200);
    }
    products[label] = slug;
    return slug;
  };
  const sell = (ctx: Ctx, slug: string, quantity: number) =>
    api()
      .post(`/api/v1/outlets/${ctx.outlet.slug}/sales`)
      .set(bearer(ctx.manager.token))
      .set('Idempotency-Key', randomUUID())
      .send({ payment_method: 'CASH', items: [{ product_slug: slug, quantity }] });
  const hq = async (path: string, query: Record<string, unknown> = {}, token = admin.token) => {
    await eventBus.idle();
    return api().get(`/api/v1/reports/${path}`).query(query).set(bearer(token));
  };
  const rowOf = (res: { body: { data: { outlets: { outlet_slug: string }[] } } }, ctx: Ctx) =>
    res.body.data.outlets.find((o) => o.outlet_slug === ctx.outlet.slug) as never as {
      revenue: string;
      units: number;
      products: { rank: number; product_slug: string; quantity: number; revenue: string }[];
    };

  beforeAll(async () => {
    admin = await createSuperAdmin();
    a = await createOutletWithManager(admin.token);
    b = await createOutletWithManager(admin.token);
    idle = await createOutletWithManager(admin.token);
    // Outlet A: 7 products with distinct unit counts; B: a single big-ticket product.
    const prices = ['10.00', '20.00', '30.00', '40.00', '50.00', '60.00', '70.00'];
    for (let i = 0; i < 7; i += 1) {
      const slug = await makeProduct(`P${i + 1}`, prices[i], [a]);
      await sell(a, slug, i + 1).expect(201); // P1 sells 1 unit ... P7 sells 7 units
    }
    const big = await makeProduct('Big', '500.00', [b]);
    await sell(b, big, 2).expect(201);
  }, 120000);

  describe('GET /reports/revenue-by-outlet', () => {
    it('totals revenue and units per outlet, biggest first, and lists outlets without sales', async () => {
      const res = await status(hq('revenue-by-outlet'), 200);
      // A: 1*10 + 2*20 + 3*30 + 4*40 + 5*50 + 6*60 + 7*70 = 1400.00, 28 units
      expect(rowOf(res as never, a)).toMatchObject({ revenue: '1400.00', units: 28 });
      expect(rowOf(res as never, b)).toMatchObject({ revenue: '1000.00', units: 2 });
      expect(rowOf(res as never, idle)).toMatchObject({ revenue: '0.00', units: 0 });
      const order = res.body.data.outlets.map((o: { outlet_slug: string }) => o.outlet_slug);
      expect(order.indexOf(a.outlet.slug)).toBeLessThan(order.indexOf(b.outlet.slug));
      expect(order.indexOf(b.outlet.slug)).toBeLessThan(order.indexOf(idle.outlet.slug));
      expect(res.body.data.total_revenue).toMatch(/^\d+\.\d{2}$/);
    });

    it('leaves voided sales out', async () => {
      const slug = await makeProduct('Voided', '100.00', [idle]);
      const sale = (await sell(idle, slug, 3).expect(201)).body.data;
      const before = await status(hq('revenue-by-outlet', { fresh: 'yes' }), 200);
      expect(rowOf(before as never, idle)).toMatchObject({ revenue: '300.00', units: 3 });
      await api()
        .post(`/api/v1/outlets/${idle.outlet.slug}/sales/${sale.receipt_no}/void`)
        .set(bearer(idle.manager.token))
        .send({ reason: 'Report check' })
        .expect(200);
      const after = await status(hq('revenue-by-outlet'), 200);
      expect(rowOf(after as never, idle)).toMatchObject({ revenue: '0.00', units: 0 });
    });

    it('only counts the days asked for', async () => {
      const day = businessDay(new Date());
      const none = await status(hq('revenue-by-outlet', { from: '2000-01-01', to: '2000-01-31' }), 200);
      expect(rowOf(none as never, a)).toMatchObject({ revenue: '0.00', units: 0 });
      const today = await status(hq('revenue-by-outlet', { from: day, to: day }), 200);
      expect(rowOf(today as never, a).revenue).toBe('1400.00');
    });
  });

  describe('GET /reports/top-products', () => {
    it('lists the top 5 of each outlet by units sold', async () => {
      const res = await status(hq('top-products'), 200);
      const top = rowOf(res as never, a).products;
      expect(top.map((p) => p.product_slug)).toEqual([
        products.P7,
        products.P6,
        products.P5,
        products.P4,
        products.P3,
      ]);
      expect(top.map((p) => p.rank)).toEqual([1, 2, 3, 4, 5]);
      expect(top[0]).toMatchObject({ quantity: 7, revenue: '490.00' });
      expect(rowOf(res as never, b).products).toEqual([
        expect.objectContaining({ product_slug: products.Big, quantity: 2, revenue: '1000.00' }),
      ]);
      expect(rowOf(res as never, idle).products).toEqual([]);
      expect(res.body.data.limit).toBe(5);
    });

    it('honours the limit and breaks ties by revenue', async () => {
      const three = await status(hq('top-products', { limit: 3 }), 200);
      expect(rowOf(three as never, a).products).toHaveLength(3);

      const tie = await createOutletWithManager(admin.token);
      const cheap = await makeProduct('Cheap', '10.00', [tie]);
      const dear = await makeProduct('Dear', '90.00', [tie]);
      await sell(tie, cheap, 2).expect(201);
      await sell(tie, dear, 2).expect(201);
      const res = await status(hq('top-products', { limit: 2 }), 200);
      expect(rowOf(res as never, tie).products.map((p) => p.product_slug)).toEqual([dear, cheap]);
    });

    it('rejects a limit outside 1 to 20', async () => {
      await status(hq('top-products', { limit: 0 }), 400);
      await status(hq('top-products', { limit: 21 }), 400);
    });
  });

  describe('GET /outlets/:outletSlug/reports/summary', () => {
    const summary = async (ctx: Ctx, query: Record<string, unknown> = {}, token = ctx.manager.token) => {
      await eventBus.idle();
      return api()
        .get(`/api/v1/outlets/${ctx.outlet.slug}/reports/summary`)
        .query(query)
        .set(bearer(token));
    };

    it('gives totals, a value for every day of the range and the best sellers', async () => {
      const res = await status(summary(a), 200);
      const data = res.body.data;
      expect(data.total_revenue).toBe('1400.00');
      expect(data.total_units).toBe(28);
      expect(data.days).toHaveLength(30);
      const day = businessDay(new Date());
      expect(data.days[29]).toEqual({ date: day, revenue: '1400.00', units: 28 });
      expect(data.days[0]).toMatchObject({ revenue: '0.00', units: 0 });
      expect(data.top_products).toHaveLength(5);
      expect(data.top_products[0]).toMatchObject({ product_slug: products.P7, rank: 1 });
    });

    it('accepts a custom range and rejects bad ones', async () => {
      const ok = await status(summary(a, { from: '2026-01-01', to: '2026-01-03' }), 200);
      expect(ok.body.data.days).toHaveLength(3);
      expect(ok.body.data.total_revenue).toBe('0.00');
      for (const query of [
        { from: '2026-02-01', to: '2026-01-01' },
        { from: '2025-01-01', to: '2026-12-31' },
        { from: '2026-02-30', to: '2026-03-01' },
        { from: 'tomorrow' },
      ]) {
        await status(summary(a, query), 400);
      }
    });

    it('is scoped to the outlet and needs outlet.reports.view', async () => {
      await status(summary(a, {}, b.manager.token), 403);
      await status(summary(a, {}, admin.token), 200);
      const role = await createOutletRole(a.manager.token, a.outlet.slug, `Cash ${uid()}`, [
        'pos.sell',
      ]);
      const staff = await createStaff(a.manager.token, a.outlet.slug, [role.slug]);
      await status(summary(a, {}, staff.token), 403);
      await api().get(`/api/v1/outlets/${a.outlet.slug}/reports/summary`).expect(401);
      await api()
        .get('/api/v1/outlets/no-such-outlet/reports/summary')
        .set(bearer(admin.token))
        .expect(404);
    });
  });

  describe('HQ report access', () => {
    it('needs reports.view_all', async () => {
      await status(hq('revenue-by-outlet', {}, a.manager.token), 403);
      await status(hq('top-products', {}, a.manager.token), 403);
      await api().get('/api/v1/reports/revenue-by-outlet').expect(401);
    });
  });

  describe('caching', () => {
    it('serves a repeat from the cache and refreshes after a sale', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const slug = await makeProduct('Cached', '25.00', [ctx]);
      await sell(ctx, slug, 1).expect(201);

      const first = await status(hq('revenue-by-outlet'), 200);
      const second = await status(hq('revenue-by-outlet'), 200);
      expect(first.body.meta.cached).toBe(false);
      expect(second.body.meta.cached).toBe(true);
      expect(second.body.meta.generated_at).toBe(first.body.meta.generated_at);
      expect(rowOf(second as never, ctx).revenue).toBe('25.00');

      await sell(ctx, slug, 2).expect(201); // clears the cached report once the summary is updated
      const third = await status(hq('revenue-by-outlet'), 200);
      expect(third.body.meta.cached).toBe(false);
      expect(rowOf(third as never, ctx).revenue).toBe('75.00');
    });

    it('recomputes on demand with fresh=yes', async () => {
      await status(hq('top-products'), 200);
      const fresh = await status(hq('top-products', { fresh: 'yes' }), 200);
      const after = await status(hq('top-products'), 200);
      expect(fresh.body.meta.cached).toBe(false);
      expect(after.body.meta.cached).toBe(true);
      expect(after.body.meta.generated_at).toBe(fresh.body.meta.generated_at);
    });

    it('drops only the outlet that sold from its own summary cache', async () => {
      const quiet = await createOutletWithManager(admin.token);
      const get = (ctx: Ctx) =>
        api()
          .get(`/api/v1/outlets/${ctx.outlet.slug}/reports/summary`)
          .set(bearer(ctx.manager.token))
          .expect(200);
      await get(quiet);
      await get(b);
      const slug = await makeProduct('Own', '15.00', [a]);
      await sell(a, slug, 1).expect(201);
      await eventBus.idle();
      expect((await get(quiet)).body.meta.cached).toBe(true);
      expect((await get(b)).body.meta.cached).toBe(true);
      expect((await get(a)).body.meta.cached).toBe(false);
    });

    it('matches a rebuild of the read model from the sales table', async () => {
      const outletRow = (await Outlet.findOne({ where: { slug: a.outlet.slug } }))!;
      const before = await sequelize.query<{ revenue: string; quantity: string }>(
        `SELECT SUM(revenue)::text AS revenue, SUM(quantity)::text AS quantity
           FROM outlet_daily_product_sales WHERE outlet_id = :id`,
        { replacements: { id: outletRow.id }, type: QueryTypes.SELECT }
      );
      const day = businessDay(new Date());
      await reportsRepository.rebuildRange(day, day, outletRow.id);
      const after = await sequelize.query<{ revenue: string; quantity: string }>(
        `SELECT SUM(revenue)::text AS revenue, SUM(quantity)::text AS quantity
           FROM outlet_daily_product_sales WHERE outlet_id = :id`,
        { replacements: { id: outletRow.id }, type: QueryTypes.SELECT }
      );
      expect(after).toEqual(before);
    });
  });
});
