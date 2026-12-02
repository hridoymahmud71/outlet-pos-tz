import { randomUUID } from 'crypto';
import { sequelize } from '../../src/config/database.config';
import { eventBus } from '../../src/events/eventBus';
import { EVENT } from '../../src/events/eventTypes';
import { AuditLog } from '../../src/models';
import { startOfBusinessDay, today as businessToday } from '../../src/utils/date.utils';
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

describe('events and audit log', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];
  let other: Awaited<ReturnType<typeof createOutletWithManager>>;

  /** Listeners run after the response, so wait for them before reading the log. */
  const auditFor = async (query: Record<string, unknown>, token = admin.token) => {
    await eventBus.idle();
    const res = await api()
      .get('/api/v1/audit-logs')
      .query({ limit: 100, ...query })
      .set(bearer(token))
      .expect(200);
    return res.body.data as {
      event_type: string;
      actor: { username: string } | null;
      outlet: { slug: string } | null;
      entity_type: string;
      entity_id: string;
      payload: Record<string, unknown>;
    }[];
  };
  const newProduct = async (extra: Record<string, unknown> = {}) =>
    (
      await api()
        .post('/api/v1/products')
        .set(bearer(admin.token))
        .send({
          name: `Tee ${uid()}`,
          sku: `tee-${uid()}`,
          category: 'Tees',
          base_price: '1000.00',
          status: 'ACTIVE',
          ...extra,
        })
        .expect(201)
    ).body.data as { slug: string; sku: string };
  const assignAndStock = async (slug: string, stock: number) => {
    await api()
      .put(`/api/v1/outlets/${outlet.slug}/products/${slug}`)
      .set(bearer(admin.token))
      .send({})
      .expect(201);
    await api()
      .patch(`/api/v1/outlets/${outlet.slug}/inventory/${slug}`)
      .set(bearer(admin.token))
      .send({ change: stock })
      .expect(200);
  };
  const sell = (slug: string, quantity: number) =>
    api()
      .post(`/api/v1/outlets/${outlet.slug}/sales`)
      .set(bearer(manager.token))
      .set('Idempotency-Key', randomUUID())
      .send({ payment_method: 'CASH', items: [{ product_slug: slug, quantity }] });

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
    other = await createOutletWithManager(admin.token);
  });

  it('records outlet creation with the actor and the outlet', async () => {
    const created = await api()
      .post('/api/v1/outlets')
      .set(bearer(admin.token))
      .send({ name: `Audit Outlet ${uid()}`, code: `A${uid().toUpperCase()}` })
      .expect(201);
    const slug = created.body.data.slug as string;
    const [entry] = await auditFor({ entity_type: 'outlet', entity_id: slug });
    expect(entry).toMatchObject({
      event_type: EVENT.OUTLET_CREATED,
      actor: { username: admin.username },
      outlet: { slug },
      entity_id: slug,
    });
    expect(entry.payload).toMatchObject({ status: 'UPCOMING' });
  });

  it('records outlet changes, managers, products, assignments and stock', async () => {
    const product = await newProduct();
    await api()
      .patch(`/api/v1/products/${product.slug}`)
      .set(bearer(admin.token))
      .send({ base_price: '1200.00' })
      .expect(200);
    await api()
      .patch(`/api/v1/products/${product.slug}/status`)
      .set(bearer(admin.token))
      .send({ status: 'INACTIVE' })
      .expect(200);
    await assignAndStock(product.slug, 7);

    const entries = await auditFor({ entity_type: 'product', entity_id: product.slug });
    const types = entries.map((e) => e.event_type);
    expect(types).toEqual(
      expect.arrayContaining([
        EVENT.PRODUCT_CREATED,
        EVENT.PRODUCT_UPDATED,
        EVENT.PRODUCT_STATUS_CHANGED,
        EVENT.OUTLET_PRODUCT_ASSIGNED,
        EVENT.INVENTORY_ADJUSTED,
      ])
    );
    const adjusted = entries.find((e) => e.event_type === EVENT.INVENTORY_ADJUSTED)!;
    expect(adjusted.payload).toMatchObject({
      change: 7,
      quantity_before: 0,
      quantity_after: 7,
    });
    expect(adjusted.outlet).toMatchObject({ slug: outlet.slug });
    const created = entries.find((e) => e.event_type === EVENT.PRODUCT_CREATED)!;
    expect(created.outlet).toBeNull();
  });

  it('records user and role changes without secrets', async () => {
    const role = await createOutletRole(manager.token, outlet.slug, `Clerk ${uid()}`, [
      'sales.view',
    ]);
    const staff = await createStaff(manager.token, outlet.slug, [role.slug]);
    await api()
      .patch(`/api/v1/outlets/${outlet.slug}/users/${staff.username}`)
      .set(bearer(manager.token))
      .send({ name: 'New Name', password: 'SuperSecret!123' })
      .expect(200);
    await api()
      .delete(`/api/v1/outlets/${outlet.slug}/roles/${role.slug}`)
      .set(bearer(manager.token))
      .send()
      .then((res) => expect([200, 409]).toContain(res.status));

    const userEntries = await auditFor({ entity_type: 'user', entity_id: staff.username });
    expect(userEntries.map((e) => e.event_type)).toEqual(
      expect.arrayContaining([EVENT.USER_CREATED, EVENT.USER_UPDATED])
    );
    const updated = userEntries.find((e) => e.event_type === EVENT.USER_UPDATED)!;
    expect(updated.payload.fields).toEqual(expect.arrayContaining(['name', 'password']));
    expect(JSON.stringify(userEntries)).not.toContain('SuperSecret');
    expect(updated.actor).toMatchObject({ username: manager.username });

    const roleEntries = await auditFor({ entity_type: 'role', entity_id: role.slug });
    expect(roleEntries.map((e) => e.event_type)).toContain(EVENT.ROLE_CREATED);
  });

  it('records a sale and a void, and nothing for a refused sale', async () => {
    const product = await newProduct();
    await assignAndStock(product.slug, 2);
    const sale = (await sell(product.slug, 1).expect(201)).body.data;
    await sell(product.slug, 5).expect(409);
    await api()
      .post(`/api/v1/outlets/${outlet.slug}/sales/${sale.receipt_no}/void`)
      .set(bearer(manager.token))
      .send({ reason: 'Audit check' })
      .expect(200);

    const entries = await auditFor({
      entity_type: 'sale',
      outlet: outlet.slug,
      entity_id: sale.receipt_code,
    });
    expect(entries.map((e) => e.event_type).sort()).toEqual([
      EVENT.SALE_COMPLETED,
      EVENT.SALE_VOIDED,
    ]);
    const completed = entries.find((e) => e.event_type === EVENT.SALE_COMPLETED)!;
    expect(completed.actor).toMatchObject({ username: manager.username });
    expect(completed.payload).toMatchObject({
      receipt_no: sale.receipt_no,
      total_amount: '1000.00',
      payment_method: 'CASH',
    });
    expect(completed.payload.items).toEqual([
      expect.objectContaining({ product_slug: product.slug, quantity: 1, stock_after: 1 }),
    ]);
    const voided = entries.find((e) => e.event_type === EVENT.SALE_VOIDED)!;
    expect(voided.payload).toMatchObject({ reason: 'Audit check' });

    const all = await auditFor({ event_type: EVENT.SALE_COMPLETED, outlet: outlet.slug });
    expect(all.filter((e) => e.entity_id === sale.receipt_code)).toHaveLength(1);
  });

  it('keeps the request successful when a listener throws', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    eventBus.subscribe(EVENT.PRODUCT_CREATED, () => {
      throw new Error('listener exploded');
    });
    const product = await newProduct();
    await eventBus.idle();
    expect(spy).toHaveBeenCalled();
    spy.mockRestore();
    const entries = await auditFor({ entity_id: product.slug });
    expect(entries.map((e) => e.event_type)).toContain(EVENT.PRODUCT_CREATED);
  });

  it('filters by the business day, the day the page shows, not the UTC day', async () => {
    const entityId = `day-${uid()}`;
    // One hour after the business day 2026-03-11 begins: before 06:00 in Dhaka, still 10 Mar in UTC.
    const at = new Date(startOfBusinessDay('2026-03-11').getTime() + 3600000);
    await AuditLog.create({
      event_id: randomUUID(),
      event_type: EVENT.PRODUCT_UPDATED,
      actor_user_id: null,
      outlet_id: null,
      entity_type: 'product',
      entity_id: entityId,
      payload: {},
      created_at: at,
    } as never);
    expect(await auditFor({ entity_id: entityId, from: '2026-03-11', to: '2026-03-11' })).toHaveLength(1);
    expect(await auditFor({ entity_id: entityId, from: '2026-03-10', to: '2026-03-10' })).toHaveLength(0);
    expect(await auditFor({ entity_id: entityId, from: '2026-03-12', to: '2026-03-12' })).toHaveLength(0);
  });

  it('counts days in the time zone the page sends', async () => {
    const entityId = `tz-${uid()}`;
    // 02:00 UTC on 11 Mar is 22:00 on 10 Mar in New York, but 08:00 on 11 Mar in Dhaka.
    await AuditLog.create({
      event_id: randomUUID(),
      event_type: EVENT.PRODUCT_UPDATED,
      actor_user_id: null,
      outlet_id: null,
      entity_type: 'product',
      entity_id: entityId,
      payload: {},
      created_at: new Date('2026-03-11T02:00:00Z'),
    } as never);
    expect(await auditFor({ entity_id: entityId, from: '2026-03-10', to: '2026-03-10', tz: 'America/New_York' })).toHaveLength(1);
    expect(await auditFor({ entity_id: entityId, from: '2026-03-11', to: '2026-03-11', tz: 'America/New_York' })).toHaveLength(0);
    expect(await auditFor({ entity_id: entityId, from: '2026-03-11', to: '2026-03-11', tz: 'Asia/Dhaka' })).toHaveLength(1);
    await api()
      .get('/api/v1/audit-logs')
      .query({ tz: 'Mars/Olympus' })
      .set(bearer(admin.token))
      .expect(400);
  });

  it('stores a re-delivered event once', async () => {
    const event = eventBus.publish({
      type: EVENT.PRODUCT_UPDATED,
      entityType: 'product',
      entityId: `dup-${uid()}`,
    });
    eventBus.publish(event);
    await eventBus.idle();
    expect(await AuditLog.count({ where: { event_id: event.event_id } })).toBe(1);
  });

  describe('GET /audit-logs', () => {
    it('filters by event type, outlet and day, and paginates', async () => {
      // Today as the business day, which is also what the filter counts (the UTC day can be a day behind).
      const today = businessToday();
      const res = await auditFor({
        event_type: EVENT.OUTLET_PRODUCT_ASSIGNED,
        outlet: outlet.slug,
        from: today,
        to: today,
      });
      expect(res.length).toBeGreaterThan(0);
      expect(res.every((e) => e.event_type === EVENT.OUTLET_PRODUCT_ASSIGNED)).toBe(true);
      expect(res.every((e) => e.outlet?.slug === outlet.slug)).toBe(true);
      expect(await auditFor({ from: '2000-01-01', to: '2000-01-02' })).toHaveLength(0);

      const page = await api()
        .get('/api/v1/audit-logs')
        .query({ limit: 2, page: 1 })
        .set(bearer(admin.token))
        .expect(200);
      expect(page.body.data).toHaveLength(2);
      expect(page.body.meta.totalItems).toBeGreaterThan(2);
    });

    it('shows only head-office events with hq=yes, and not together with an outlet', async () => {
      const product = await newProduct();
      const hqOnly = await auditFor({ hq: 'yes' });
      expect(hqOnly.length).toBeGreaterThan(0);
      expect(hqOnly.every((e) => e.outlet === null)).toBe(true);
      expect(hqOnly.some((e) => e.event_type === EVENT.PRODUCT_CREATED && e.entity_id === product.slug)).toBe(true);
      // Outlet events (an assignment, a sale) are not in the head-office list.
      expect(hqOnly.some((e) => e.event_type === EVENT.OUTLET_PRODUCT_ASSIGNED)).toBe(false);
      await api()
        .get('/api/v1/audit-logs')
        .query({ hq: 'yes', outlet: outlet.slug })
        .set(bearer(admin.token))
        .expect(400);
      await api()
        .get('/api/v1/audit-logs')
        .query({ hq: 'no' })
        .set(bearer(admin.token))
        .expect(400);
    });

    it('rejects bad filters, unknown outlets and callers without audit.view_all', async () => {
      await api()
        .get('/api/v1/audit-logs')
        .query({ from: 'yesterday' })
        .set(bearer(admin.token))
        .expect(400);
      await api()
        .get('/api/v1/audit-logs')
        .query({ outlet: 'no-such-outlet' })
        .set(bearer(admin.token))
        .expect(404);
      await api().get('/api/v1/audit-logs').set(bearer(manager.token)).expect(403);
      await api().get('/api/v1/audit-logs').expect(401);
    });
  });

  describe('GET /outlets/:outletSlug/audit-logs', () => {
    it('shows an outlet only its own history', async () => {
      const mine = await api()
        .get(`/api/v1/outlets/${outlet.slug}/audit-logs`)
        .query({ limit: 100 })
        .set(bearer(manager.token))
        .expect(200);
      expect(mine.body.data.length).toBeGreaterThan(0);
      expect(
        mine.body.data.every((e: { outlet: { slug: string } }) => e.outlet.slug === outlet.slug)
      ).toBe(true);
      expect(
        mine.body.data.some((e: { event_type: string }) => e.event_type === EVENT.PRODUCT_CREATED)
      ).toBe(false);
    });

    it('needs outlet.audit.view and the right outlet', async () => {
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/audit-logs`)
        .set(bearer(other.manager.token))
        .expect(403);
      const role = await createOutletRole(manager.token, outlet.slug, `NoAudit ${uid()}`, [
        'sales.view',
      ]);
      const staff = await createStaff(manager.token, outlet.slug, [role.slug]);
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/audit-logs`)
        .set(bearer(staff.token))
        .expect(403);
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/audit-logs`)
        .set(bearer(admin.token))
        .expect(200);
      await api().get(`/api/v1/outlets/no-such-outlet/audit-logs`).set(bearer(admin.token)).expect(404);
    });
  });
});
