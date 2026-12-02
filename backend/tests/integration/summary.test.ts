import { randomUUID } from 'crypto';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../../src/config/database.config';
import { eventBus } from '../../src/events/eventBus';
import { EVENT } from '../../src/events/eventTypes';
import { Outlet, OutletDailyProductSales, Product } from '../../src/models';
import { reportsRepository } from '../../src/modules/reports/reports.repository';
import { businessDay } from '../../src/utils/date.utils';
import { api } from '../helpers/http';
import {
  bearer,
  createOutletWithManager,
  createSuperAdmin,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

type Ctx = Awaited<ReturnType<typeof createOutletWithManager>>;

describe('daily summary and low stock', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;

  const setup = async (stock: number, price = '100.00') => {
    const ctx: Ctx = await createOutletWithManager(admin.token);
    const outletRow = (await Outlet.findOne({ where: { slug: ctx.outlet.slug } }))!;
    const created = await api()
      .post('/api/v1/products')
      .set(bearer(admin.token))
      .send({
        name: `Cap ${uid()}`,
        sku: `cap-${uid()}`,
        category: 'Caps',
        base_price: price,
        status: 'ACTIVE',
      })
      .expect(201);
    const slug = created.body.data.slug as string;
    const product = (await Product.findOne({ where: { slug } }))!;
    await api()
      .put(`/api/v1/outlets/${ctx.outlet.slug}/products/${slug}`)
      .set(bearer(admin.token))
      .send({})
      .expect(201);
    if (stock) {
      await api()
        .patch(`/api/v1/outlets/${ctx.outlet.slug}/inventory/${slug}`)
        .set(bearer(admin.token))
        .send({ change: stock })
        .expect(200);
    }
    return { ...ctx, outletId: outletRow.id, productId: product.id, slug };
  };
  type Setup = Awaited<ReturnType<typeof setup>>;

  const sell = (s: Setup, quantity: number) =>
    api()
      .post(`/api/v1/outlets/${s.outlet.slug}/sales`)
      .set(bearer(s.manager.token))
      .set('Idempotency-Key', randomUUID())
      .send({ payment_method: 'CASH', items: [{ product_slug: s.slug, quantity }] });
  const voidSale = (s: Setup, receiptNo: number) =>
    api()
      .post(`/api/v1/outlets/${s.outlet.slug}/sales/${receiptNo}/void`)
      .set(bearer(s.manager.token))
      .send({ reason: 'Summary check' });
  const summaryOf = async (s: Setup) => {
    await eventBus.idle();
    const rows = await OutletDailyProductSales.findAll({ where: { outlet_id: s.outletId } });
    return rows.map((r) => ({
      day: r.sales_date,
      quantity: r.quantity,
      revenue: r.revenue,
    }));
  };
  const lowStockEvents = async (s: Setup) => {
    await eventBus.idle();
    const res = await api()
      .get(`/api/v1/outlets/${s.outlet.slug}/audit-logs`)
      .query({ event_type: EVENT.INVENTORY_LOW_STOCK, limit: 100 })
      .set(bearer(admin.token))
      .expect(200);
    return res.body.data as { entity_id: string; payload: Record<string, unknown> }[];
  };
  const adjust = (s: Setup, body: Record<string, unknown>) =>
    api()
      .patch(`/api/v1/outlets/${s.outlet.slug}/inventory/${s.slug}`)
      .set(bearer(admin.token))
      .send(body);

  beforeAll(async () => {
    admin = await createSuperAdmin();
  });

  describe('daily product summary', () => {
    it('follows sales and voids for the business day', async () => {
      const s = await setup(50, '120.50');
      const day = businessDay(new Date());

      await sell(s, 2).expect(201);
      expect(await summaryOf(s)).toEqual([{ day, quantity: 2, revenue: '241.00' }]);

      const second = (await sell(s, 3).expect(201)).body.data;
      expect(await summaryOf(s)).toEqual([{ day, quantity: 5, revenue: '602.50' }]);

      await voidSale(s, second.receipt_no).expect(200);
      expect(await summaryOf(s)).toEqual([{ day, quantity: 2, revenue: '241.00' }]);

      await voidSale(s, 1).expect(200);
      expect(await summaryOf(s)).toEqual([]);
    });

    it('does not count a refused sale', async () => {
      const s = await setup(1);
      await sell(s, 5).expect(409);
      expect(await summaryOf(s)).toEqual([]);
    });

    it('gives the same totals when an event is delivered twice', async () => {
      const s = await setup(10);
      const sale = (await sell(s, 4).expect(201)).body.data;
      await eventBus.idle();
      eventBus.publish({
        type: EVENT.SALE_COMPLETED,
        outletId: s.outletId,
        entityType: 'sale',
        entityId: sale.receipt_code,
        payload: { sold_at: sale.created_at, items: [] },
      });
      expect(await summaryOf(s)).toEqual([
        { day: businessDay(new Date()), quantity: 4, revenue: '400.00' },
      ]);
    });

    it('stays exact under 25 simultaneous sales', async () => {
      const s = await setup(100);
      const results = await Promise.all(Array.from({ length: 25 }, () => sell(s, 2)));
      expect(results.every((r) => r.status === 201)).toBe(true);
      expect(await summaryOf(s)).toEqual([
        { day: businessDay(new Date()), quantity: 50, revenue: '5000.00' },
      ]);
    }, 60000);

    it('rebuilds a range from the sales table, per outlet and by business day', async () => {
      const s = await setup(20);
      const other = await setup(20);
      await sell(s, 3).expect(201);
      await sell(other, 1).expect(201);
      await eventBus.idle();

      // Put the sale at 20:30 UTC on a fixed date: which business day that is depends on BUSINESS_TZ.
      const moment = new Date('2026-03-01T20:30:00.000Z');
      await sequelize.query(
        `UPDATE sales SET created_at = :moment WHERE outlet_id = :outletId`,
        { replacements: { moment, outletId: s.outletId }, type: QueryTypes.UPDATE }
      );
      const day = businessDay(moment);

      await OutletDailyProductSales.destroy({ where: { outlet_id: s.outletId } });
      await reportsRepository.rebuildRange(day, day, s.outletId);
      expect(await summaryOf(s)).toEqual([{ day, quantity: 3, revenue: '300.00' }]);
      // The other outlet was not touched by an outlet-scoped rebuild.
      expect(await summaryOf(other)).toEqual([
        { day: businessDay(new Date()), quantity: 1, revenue: '100.00' },
      ]);

      // Rebuilding twice, or over a wider range, gives the same answer.
      await reportsRepository.rebuildRange('2026-02-28', '2026-03-03', s.outletId);
      await reportsRepository.rebuildRange('2026-02-28', '2026-03-03');
      expect(await summaryOf(s)).toEqual([{ day, quantity: 3, revenue: '300.00' }]);
    });
  });

  describe('low stock alerts', () => {
    it('fires once when a sale takes stock down to the threshold', async () => {
      const s = await setup(10); // threshold defaults to 5
      await sell(s, 4).expect(201); // 6 left, still above
      expect(await lowStockEvents(s)).toHaveLength(0);

      await sell(s, 1).expect(201); // 5 left: crossed
      const events = await lowStockEvents(s);
      expect(events).toHaveLength(1);
      expect(events[0].entity_id).toBe(s.slug);
      expect(events[0].payload).toMatchObject({
        quantity: 5,
        low_stock_threshold: 5,
        caused_by: EVENT.SALE_COMPLETED,
      });

      await sell(s, 1).expect(201); // 4 left: already low, no repeat
      expect(await lowStockEvents(s)).toHaveLength(1);
    });

    it('fires again after stock recovered and fell back', async () => {
      const s = await setup(10);
      await adjust(s, { change: -6 }).expect(200); // 4: crossed
      expect(await lowStockEvents(s)).toHaveLength(1);
      await adjust(s, { change: 20 }).expect(200); // 24: recovered, no event
      await adjust(s, { change: -19 }).expect(200); // 5: crossed again
      const events = await lowStockEvents(s);
      expect(events).toHaveLength(2);
      expect(events[0].payload).toMatchObject({ caused_by: EVENT.INVENTORY_ADJUSTED });
    });

    it('does not fire for a rise, a void, or a refused sale', async () => {
      const s = await setup(6);
      await adjust(s, { change: 10 }).expect(200);
      const sale = (await sell(s, 1).expect(201)).body.data;
      await voidSale(s, sale.receipt_no).expect(200);
      await sell(s, 100).expect(409);
      expect(await lowStockEvents(s)).toHaveLength(0);
    });

    it('counts two simultaneous sales that cross the line as one crossing', async () => {
      const s = await setup(7);
      const results = await Promise.all([sell(s, 2), sell(s, 2)]); // 7 -> 3, one of them crosses
      expect(results.every((r) => r.status === 201)).toBe(true);
      expect(await lowStockEvents(s)).toHaveLength(1);
    });
  });
});
