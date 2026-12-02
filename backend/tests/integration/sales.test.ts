import { randomUUID } from 'crypto';
import { sequelize } from '../../src/config/database.config';
import { Outlet, OutletReceiptCounter, Sale } from '../../src/models';
import { startOfBusinessDay, today as businessToday } from '../../src/utils/date.utils';
import { api } from '../helpers/http';
import {
  bearer,
  createOutlet,
  createOutletRole,
  createOutletWithManager,
  createStaff,
  createSuperAdmin,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

type Ctx = Awaited<ReturnType<typeof createOutletWithManager>>;

describe('sales', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Ctx['outlet'];
  let manager: Ctx['manager'];
  let other: Ctx;

  const names = new Map<string, string>();
  const newProduct = async (
    stock: number,
    opts: { price?: string | number; override?: string | number; outletCtx?: Ctx } = {}
  ) => {
    const target = opts.outletCtx ?? { outlet, manager };
    const created = await api()
      .post('/api/v1/products')
      .set(bearer(admin.token))
      .send({
        name: `Shirt ${uid()}`,
        sku: `sh-${uid()}`,
        category: 'Shirts',
        base_price: opts.price ?? '1000.00',
        status: 'ACTIVE',
      })
      .expect(201);
    const product = created.body.data as { slug: string; name: string };
    names.set(product.slug, product.name);
    await api()
      .put(`/api/v1/outlets/${target.outlet.slug}/products/${product.slug}`)
      .set(bearer(admin.token))
      .send(opts.override !== undefined ? { price_override: opts.override } : {})
      .expect(201);
    if (stock > 0) {
      await api()
        .patch(`/api/v1/outlets/${target.outlet.slug}/inventory/${product.slug}`)
        .set(bearer(admin.token))
        .send({ change: stock })
        .expect(200);
    }
    return product;
  };
  const stockOf = async (slug: string, ctx: { outlet: { slug: string } } = { outlet }) => {
    const res = await api()
      .get(`/api/v1/outlets/${ctx.outlet.slug}/inventory`)
      .query({ search: names.get(slug) })
      .set(bearer(admin.token))
      .expect(200);
    return (
      res.body.data.find((p: { product_slug: string }) => p.product_slug === slug)
        ?.quantity as number
    );
  };
  const sell = (
    items: { product_slug: string; quantity: number }[],
    opts: { key?: string; token?: string; outletSlug?: string; payment?: string } = {}
  ) =>
    api()
      .post(`/api/v1/outlets/${opts.outletSlug ?? outlet.slug}/sales`)
      .set(bearer(opts.token ?? manager.token))
      .set('Idempotency-Key', opts.key ?? randomUUID())
      .send({ payment_method: opts.payment ?? 'CASH', items });
  const counterOf = async (slug: string) => {
    const row = await Outlet.findOne({ where: { slug } });
    const counter = await OutletReceiptCounter.findOne({ where: { outlet_id: row!.id } });
    return counter!.last_number;
  };

  beforeAll(async () => {
    admin = await createSuperAdmin();
    const first = await createOutletWithManager(admin.token);
    outlet = first.outlet;
    manager = first.manager;
    other = await createOutletWithManager(admin.token);
  });

  describe('POST /outlets/:outletSlug/sales', () => {
    it('completes a sale: totals, server prices, stock, receipt 1', async () => {
      const inner = await createOutletWithManager(admin.token);
      const fresh = {
        a: await newProduct(10, { price: '1850.00', outletCtx: inner }),
        b: await newProduct(5, { price: '1000.00', override: '900.50', outletCtx: inner }),
      };
      const res = await sell(
        [
          { product_slug: fresh.a.slug, quantity: 2 },
          { product_slug: fresh.b.slug, quantity: 3 },
        ],
        { outletSlug: inner.outlet.slug, token: inner.manager.token, payment: 'CARD' }
      ).expect(201);

      const sale = res.body.data;
      expect(sale.receipt_no).toBe(1);
      expect(sale.receipt_code).toBe(`${inner.outlet.code}-000001`);
      expect(sale.status).toBe('COMPLETED');
      expect(sale.payment_method).toBe('CARD');
      expect(sale.total_amount).toBe('6401.50');
      expect(sale.cashier.username).toBe(inner.manager.username);
      expect(sale.items).toHaveLength(2);
      const line = sale.items.find((i: { product_slug: string }) => i.product_slug === fresh.b.slug);
      expect(line).toMatchObject({ quantity: 3, unit_price: '900.50', line_total: '2701.50' });

      expect(await stockOf(fresh.a.slug, inner)).toBe(8);
      expect(await stockOf(fresh.b.slug, inner)).toBe(2);
    });

    it('numbers receipts 1, 2, 3 per outlet, independently', async () => {
      const mine = await createOutletWithManager(admin.token);
      const theirs = await createOutletWithManager(admin.token);
      const p1 = await newProduct(10, { outletCtx: mine });
      const p2 = await newProduct(10, { outletCtx: theirs });
      const numbers: number[] = [];
      for (let i = 0; i < 3; i++) {
        const res = await sell([{ product_slug: p1.slug, quantity: 1 }], {
          outletSlug: mine.outlet.slug,
          token: mine.manager.token,
        }).expect(201);
        numbers.push(res.body.data.receipt_no);
      }
      expect(numbers).toEqual([1, 2, 3]);
      const first = await sell([{ product_slug: p2.slug, quantity: 1 }], {
        outletSlug: theirs.outlet.slug,
        token: theirs.manager.token,
      }).expect(201);
      expect(first.body.data.receipt_no).toBe(1);
    });

    it('merges the same product on two lines', async () => {
      const p = await newProduct(10);
      const res = await sell([
        { product_slug: p.slug, quantity: 2 },
        { product_slug: p.slug, quantity: 3 },
      ]).expect(201);
      expect(res.body.data.items).toHaveLength(1);
      expect(res.body.data.items[0].quantity).toBe(5);
      expect(await stockOf(p.slug)).toBe(5);
    });

    it('refuses to oversell (409) and rolls back every line and the receipt number', async () => {
      const ok = await newProduct(10);
      const short = await newProduct(1);
      const before = await counterOf(outlet.slug);
      const res = await sell([
        { product_slug: ok.slug, quantity: 4 },
        { product_slug: short.slug, quantity: 2 },
      ]).expect(409);
      expect(res.body.errors[0]).toMatch(/requested 2, available 1/);
      expect(await stockOf(ok.slug)).toBe(10);
      expect(await stockOf(short.slug)).toBe(1);
      expect(await counterOf(outlet.slug)).toBe(before);
    });

    it('answers 422 for unassigned, unknown, switched-off and not-yet-active products', async () => {
      const loose = await api()
        .post('/api/v1/products')
        .set(bearer(admin.token))
        .send({ name: `Loose ${uid()}`, sku: `ls-${uid()}`, category: 'Misc', base_price: 5, status: 'ACTIVE' })
        .expect(201);
      await sell([{ product_slug: loose.body.data.slug, quantity: 1 }]).expect(422);
      await sell([{ product_slug: 'no-such-product', quantity: 1 }]).expect(422);

      const off = await newProduct(5);
      await api()
        .put(`/api/v1/outlets/${outlet.slug}/products/${off.slug}`)
        .set(bearer(admin.token))
        .send({ is_active: false })
        .expect(200);
      await sell([{ product_slug: off.slug, quantity: 1 }]).expect(422);

      const paused = await newProduct(5);
      await api()
        .patch(`/api/v1/products/${paused.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'INACTIVE' })
        .expect(200);
      await sell([{ product_slug: paused.slug, quantity: 1 }]).expect(422);
    });

    it('sells a discontinued product while stock lasts', async () => {
      const p = await newProduct(2);
      await api()
        .patch(`/api/v1/products/${p.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'DISCONTINUED' })
        .expect(200);
      await sell([{ product_slug: p.slug, quantity: 2 }]).expect(201);
      await sell([{ product_slug: p.slug, quantity: 1 }]).expect(409);
    });

    it('validates the body and the idempotency header', async () => {
      const p = await newProduct(5);
      await sell([]).expect(400);
      await sell([{ product_slug: p.slug, quantity: 0 }]).expect(400);
      await sell([{ product_slug: p.slug, quantity: 1000 }]).expect(400);
      await sell([{ product_slug: p.slug, quantity: 1 }], { payment: 'BITCOIN' }).expect(400);
      await sell([{ product_slug: p.slug, quantity: 1 }], { key: 'not-a-uuid' }).expect(400);
      await api()
        .post(`/api/v1/outlets/${outlet.slug}/sales`)
        .set(bearer(manager.token))
        .send({ payment_method: 'CASH', items: [{ product_slug: p.slug, quantity: 1 }] })
        .expect(400);
    });

    it('refuses an outlet that is not ACTIVE', async () => {
      const closed = await createOutletWithManager(admin.token);
      const p = await newProduct(5, { outletCtx: closed });
      await api()
        .patch(`/api/v1/outlets/${closed.outlet.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'TEMPORARILY_CLOSED' })
        .expect(200);
      await sell([{ product_slug: p.slug, quantity: 1 }], {
        outletSlug: closed.outlet.slug,
        token: closed.manager.token,
      }).expect(409);
      const upcoming = await createOutlet(admin.token);
      await sell([{ product_slug: p.slug, quantity: 1 }], {
        outletSlug: upcoming.slug,
        token: admin.token,
      }).expect(409);
    });

    it('needs pos.sell in the outlet, and other outlets are out of reach', async () => {
      const p = await newProduct(5);
      const role = await createOutletRole(manager.token, outlet.slug, `Viewer ${uid()}`, [
        'sales.view',
      ]);
      const viewer = await createStaff(manager.token, outlet.slug, [role.slug]);
      await sell([{ product_slug: p.slug, quantity: 1 }], { token: viewer.token }).expect(403);
      await sell([{ product_slug: p.slug, quantity: 1 }], { token: other.manager.token }).expect(403);
      await api()
        .post(`/api/v1/outlets/${outlet.slug}/sales`)
        .set('Idempotency-Key', randomUUID())
        .send({ payment_method: 'CASH', items: [{ product_slug: p.slug, quantity: 1 }] })
        .expect(401);
    });
  });

  describe('idempotency', () => {
    it('replays the same key and body without selling twice', async () => {
      const p = await newProduct(10);
      const key = randomUUID();
      const items = [{ product_slug: p.slug, quantity: 3 }];
      const first = await sell(items, { key }).expect(201);
      const again = await sell(items, { key }).expect(200);
      expect(again.body.data.receipt_no).toBe(first.body.data.receipt_no);
      expect(again.body.data.total_amount).toBe(first.body.data.total_amount);
      expect(await stockOf(p.slug)).toBe(7);
    });

    it('treats the same lines in another order as the same request', async () => {
      const a = await newProduct(10);
      const b = await newProduct(10);
      const key = randomUUID();
      await sell(
        [
          { product_slug: a.slug, quantity: 1 },
          { product_slug: b.slug, quantity: 2 },
        ],
        { key }
      ).expect(201);
      await sell(
        [
          { product_slug: b.slug, quantity: 2 },
          { product_slug: a.slug, quantity: 1 },
        ],
        { key }
      ).expect(200);
    });

    it('refuses the same key with a different body (409)', async () => {
      const p = await newProduct(10);
      const key = randomUUID();
      await sell([{ product_slug: p.slug, quantity: 1 }], { key }).expect(201);
      await sell([{ product_slug: p.slug, quantity: 2 }], { key }).expect(409);
      await sell([{ product_slug: p.slug, quantity: 1 }], { key, payment: 'CARD' }).expect(409);
      expect(await stockOf(p.slug)).toBe(9);
    });

    it('lets 10 simultaneous requests with one key create one sale', async () => {
      const p = await newProduct(20);
      const key = randomUUID();
      const results = await Promise.all(
        Array.from({ length: 10 }, () => sell([{ product_slug: p.slug, quantity: 2 }], { key }))
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(1);
      expect(results.filter((r) => r.status === 200)).toHaveLength(9);
      expect(new Set(results.map((r) => r.body.data.receipt_no)).size).toBe(1);
      expect(await stockOf(p.slug)).toBe(18);
    });
  });

  describe('concurrency', () => {
    it('gives 50 simultaneous sales the receipts 1..50 with no gaps', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const p = await newProduct(100, { outletCtx: ctx });
      const results = await Promise.all(
        Array.from({ length: 50 }, () =>
          sell([{ product_slug: p.slug, quantity: 1 }], {
            outletSlug: ctx.outlet.slug,
            token: ctx.manager.token,
          })
        )
      );
      expect(results.every((r) => r.status === 201)).toBe(true);
      const numbers = results.map((r) => r.body.data.receipt_no as number).sort((x, y) => x - y);
      expect(numbers).toEqual(Array.from({ length: 50 }, (_, i) => i + 1));
      expect(await stockOf(p.slug, ctx)).toBe(50);
    }, 60000);

    it('never oversells: 30 sales against 10 units give 10 sales and 20 refusals', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const p = await newProduct(10, { outletCtx: ctx });
      const results = await Promise.all(
        Array.from({ length: 30 }, () =>
          sell([{ product_slug: p.slug, quantity: 1 }], {
            outletSlug: ctx.outlet.slug,
            token: ctx.manager.token,
          })
        )
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(10);
      expect(results.filter((r) => r.status === 409)).toHaveLength(20);
      expect(await stockOf(p.slug, ctx)).toBe(0);
      const numbers = results
        .filter((r) => r.status === 201)
        .map((r) => r.body.data.receipt_no as number)
        .sort((x, y) => x - y);
      expect(numbers).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(await counterOf(ctx.outlet.slug)).toBe(10);
    }, 60000);

    it('does not deadlock when sales list the same products in opposite order', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const a = await newProduct(100, { outletCtx: ctx });
      const b = await newProduct(100, { outletCtx: ctx });
      const results = await Promise.all(
        Array.from({ length: 20 }, (_, i) =>
          sell(
            i % 2
              ? [
                  { product_slug: a.slug, quantity: 1 },
                  { product_slug: b.slug, quantity: 1 },
                ]
              : [
                  { product_slug: b.slug, quantity: 1 },
                  { product_slug: a.slug, quantity: 1 },
                ],
            { outletSlug: ctx.outlet.slug, token: ctx.manager.token }
          )
        )
      );
      expect(results.every((r) => r.status === 201)).toBe(true);
      expect(await stockOf(a.slug, ctx)).toBe(80);
      expect(await stockOf(b.slug, ctx)).toBe(80);
    }, 60000);
  });

  describe('receipts and lists', () => {
    it('gets a receipt with its lines, 404 for unknown numbers, 403 for other outlets', async () => {
      const p = await newProduct(5);
      const sale = (await sell([{ product_slug: p.slug, quantity: 2 }]).expect(201)).body.data;
      const res = await api()
        .get(`/api/v1/outlets/${outlet.slug}/sales/${sale.receipt_no}`)
        .set(bearer(manager.token))
        .expect(200);
      expect(res.body.data.items[0]).toMatchObject({ product_slug: p.slug, quantity: 2 });
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/sales/999999`)
        .set(bearer(manager.token))
        .expect(404);
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/sales/${sale.receipt_no}`)
        .set(bearer(other.manager.token))
        .expect(403);
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/sales/abc`)
        .set(bearer(manager.token))
        .expect(400);
    });

    it('lists newest first with status, payment and date filters', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const p = await newProduct(20, { outletCtx: ctx });
      const opts = { outletSlug: ctx.outlet.slug, token: ctx.manager.token };
      const one = (await sell([{ product_slug: p.slug, quantity: 1 }], opts).expect(201)).body.data;
      await sell([{ product_slug: p.slug, quantity: 1 }], { ...opts, payment: 'CARD' }).expect(201);
      await sell([{ product_slug: p.slug, quantity: 1 }], opts).expect(201);
      await api()
        .post(`/api/v1/outlets/${ctx.outlet.slug}/sales/${one.receipt_no}/void`)
        .set(bearer(ctx.manager.token))
        .send({ reason: 'Test void' })
        .expect(200);

      const list = (query: Record<string, unknown>) =>
        api()
          .get(`/api/v1/outlets/${ctx.outlet.slug}/sales`)
          .query(query)
          .set(bearer(ctx.manager.token))
          .expect(200);
      const all = await list({});
      expect(all.body.data.map((s: { receipt_no: number }) => s.receipt_no)).toEqual([3, 2, 1]);
      expect(all.body.meta.totalItems).toBe(3);
      expect(all.body.data[0].items).toBeUndefined();
      expect((await list({ status: 'VOIDED' })).body.data).toHaveLength(1);
      expect((await list({ status: 'COMPLETED' })).body.data).toHaveLength(2);
      expect((await list({ payment_method: 'CARD' })).body.data).toHaveLength(1);
      // Today as the business day, which is also what the filter counts (the UTC day can be a day behind).
      const today = businessToday();
      expect((await list({ from: today, to: today })).body.data).toHaveLength(3);
      expect((await list({ from: '2000-01-01', to: '2000-01-02' })).body.data).toHaveLength(0);
      expect((await list({ limit: 2, page: 2 })).body.data).toHaveLength(1);
      await api()
        .get(`/api/v1/outlets/${ctx.outlet.slug}/sales`)
        .query({ from: 'yesterday' })
        .set(bearer(ctx.manager.token))
        .expect(400);
    });
  });

  describe('days are business days', () => {
    it('filters by the day in the business time zone, the day the table shows, not the UTC day', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const p = await newProduct(5, { outletCtx: ctx });
      const opts = { outletSlug: ctx.outlet.slug, token: ctx.manager.token };
      const made = (await sell([{ product_slug: p.slug, quantity: 1 }], opts).expect(201)).body.data;
      // One hour after the business day 2026-03-11 begins: before 06:00 in Dhaka, still 10 Mar in UTC.
      const soldAt = new Date(startOfBusinessDay('2026-03-11').getTime() + 3600000);
      const outletRow = await Outlet.findOne({ where: { slug: ctx.outlet.slug } });
      await Sale.update({ created_at: soldAt }, { where: { outlet_id: outletRow!.id, receipt_no: made.receipt_no } });

      const found = async (from: string, to: string) =>
        (
          await api()
            .get(`/api/v1/outlets/${ctx.outlet.slug}/sales`)
            .query({ from, to })
            .set(bearer(ctx.manager.token))
            .expect(200)
        ).body.data.length;
      expect(await found('2026-03-11', '2026-03-11')).toBe(1);
      expect(await found('2026-03-10', '2026-03-10')).toBe(0);
      expect(await found('2026-03-10', '2026-03-12')).toBe(1);
      expect(await found('2026-03-12', '2026-03-12')).toBe(0);
    });
  });

  describe('days in the viewer time zone', () => {
    it('counts days in the zone the page sends, so the day picked is the day it shows', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const p = await newProduct(5, { outletCtx: ctx });
      const opts = { outletSlug: ctx.outlet.slug, token: ctx.manager.token };
      const made = (await sell([{ product_slug: p.slug, quantity: 1 }], opts).expect(201)).body.data;
      // 02:00 UTC on 11 Mar is 22:00 on 10 Mar in New York, but 08:00 on 11 Mar in Dhaka.
      const outletRow = await Outlet.findOne({ where: { slug: ctx.outlet.slug } });
      await Sale.update(
        { created_at: new Date('2026-03-11T02:00:00Z') },
        { where: { outlet_id: outletRow!.id, receipt_no: made.receipt_no } }
      );
      const found = async (day: string, tz: string) =>
        (
          await api()
            .get(`/api/v1/outlets/${ctx.outlet.slug}/sales`)
            .query({ from: day, to: day, tz })
            .set(bearer(ctx.manager.token))
            .expect(200)
        ).body.data.length;
      expect(await found('2026-03-10', 'America/New_York')).toBe(1);
      expect(await found('2026-03-11', 'America/New_York')).toBe(0);
      expect(await found('2026-03-11', 'Asia/Dhaka')).toBe(1);
      expect(await found('2026-03-10', 'Asia/Dhaka')).toBe(0);
    });

    it('rejects a time zone that does not exist, and accepts none', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const list = (query: Record<string, unknown>) =>
        api().get(`/api/v1/outlets/${ctx.outlet.slug}/sales`).query(query).set(bearer(ctx.manager.token));
      await list({ from: '2026-03-11', tz: 'Mars/Olympus' }).expect(400);
      await list({ from: '2026-03-11', tz: 'UTC' }).expect(200);
      await list({ from: '2026-03-11', tz: '' }).expect(200);
      await list({ from: '2026-03-11' }).expect(200);
    });
  });

  describe('search', () => {
    it('finds a receipt by its code, part of it, or its number, and treats % and _ literally', async () => {
      const ctx = await createOutletWithManager(admin.token);
      const p = await newProduct(20, { outletCtx: ctx });
      const opts = { outletSlug: ctx.outlet.slug, token: ctx.manager.token };
      const made = [];
      for (let i = 0; i < 3; i += 1) {
        made.push((await sell([{ product_slug: p.slug, quantity: 1 }], opts).expect(201)).body.data);
      }
      const find = async (search: string) =>
        (
          await api()
            .get(`/api/v1/outlets/${ctx.outlet.slug}/sales`)
            .query({ search })
            .set(bearer(ctx.manager.token))
            .expect(200)
        ).body.data.map((s: { receipt_no: number }) => s.receipt_no);

      expect(await find(made[1].receipt_code)).toEqual([2]);
      expect(await find(made[1].receipt_code.toLowerCase())).toEqual([2]);
      expect(await find('000003')).toEqual([3]);
      expect(await find('1')).toContain(1); // the number 1 (and any code that contains a 1)
      expect(await find('ZZZ-999')).toEqual([]);
      expect(await find('%')).toEqual([]); // not a wildcard
      expect(await find('_')).toEqual([]);
      expect(await find('')).toEqual([3, 2, 1]);
    });
  });

  describe('POST /outlets/:outletSlug/sales/:receiptNo/void', () => {
    const voidSale = (receiptNo: number, reason = 'Customer changed their mind', token = manager.token) =>
      api()
        .post(`/api/v1/outlets/${outlet.slug}/sales/${receiptNo}/void`)
        .set(bearer(token))
        .send({ reason });

    it('voids a sale, restores stock and keeps the receipt number used', async () => {
      const p = await newProduct(10);
      const sale = (await sell([{ product_slug: p.slug, quantity: 4 }]).expect(201)).body.data;
      expect(await stockOf(p.slug)).toBe(6);

      const res = await voidSale(sale.receipt_no).expect(200);
      expect(res.body.data).toMatchObject({
        status: 'VOIDED',
        void_reason: 'Customer changed their mind',
      });
      expect(res.body.data.voided_by.username).toBe(manager.username);
      expect(res.body.data.voided_at).toBeTruthy();
      expect(await stockOf(p.slug)).toBe(10);

      const next = await sell([{ product_slug: p.slug, quantity: 1 }]).expect(201);
      expect(next.body.data.receipt_no).toBeGreaterThan(sale.receipt_no);
    });

    it('refuses a second void (409) without restoring stock twice', async () => {
      const p = await newProduct(10);
      const sale = (await sell([{ product_slug: p.slug, quantity: 4 }]).expect(201)).body.data;
      await voidSale(sale.receipt_no).expect(200);
      await voidSale(sale.receipt_no).expect(409);
      expect(await stockOf(p.slug)).toBe(10);
    });

    it('lets only one of many simultaneous voids through', async () => {
      const p = await newProduct(10);
      const sale = (await sell([{ product_slug: p.slug, quantity: 4 }]).expect(201)).body.data;
      const results = await Promise.all(
        Array.from({ length: 8 }, () => voidSale(sale.receipt_no))
      );
      expect(results.filter((r) => r.status === 200)).toHaveLength(1);
      expect(results.filter((r) => r.status === 409)).toHaveLength(7);
      expect(await stockOf(p.slug)).toBe(10);
    });

    it('validates, 404s, and needs sales.void in the right outlet', async () => {
      const p = await newProduct(5);
      const sale = (await sell([{ product_slug: p.slug, quantity: 1 }]).expect(201)).body.data;
      await voidSale(sale.receipt_no, 'no').expect(400);
      await voidSale(999999).expect(404);

      const role = await createOutletRole(manager.token, outlet.slug, `Cashier ${uid()}`, [
        'pos.sell',
        'sales.view',
      ]);
      const cashier = await createStaff(manager.token, outlet.slug, [role.slug]);
      await voidSale(sale.receipt_no, 'Customer changed their mind', cashier.token).expect(403);
      await voidSale(sale.receipt_no, 'Customer changed their mind', other.manager.token).expect(403);
      await voidSale(sale.receipt_no, 'HQ correction', admin.token).expect(200);
    });

    it('keeps a voided sale readable with its lines', async () => {
      const p = await newProduct(5);
      const sale = (await sell([{ product_slug: p.slug, quantity: 1 }]).expect(201)).body.data;
      await voidSale(sale.receipt_no).expect(200);
      const res = await api()
        .get(`/api/v1/outlets/${outlet.slug}/sales/${sale.receipt_no}`)
        .set(bearer(manager.token))
        .expect(200);
      expect(res.body.data.status).toBe('VOIDED');
      expect(res.body.data.items).toHaveLength(1);
    });
  });
});
