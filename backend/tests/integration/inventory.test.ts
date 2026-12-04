import { sequelize } from '../../src/config/database.config';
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

describe('inventory', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];
  let otherManager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];

  const stockPath = (slug: string, outletSlug = outlet.slug) =>
    `/api/v1/outlets/${outletSlug}/inventory/${slug}`;
  const newAssigned = async (outletSlug = outlet.slug, extra: Record<string, unknown> = {}) => {
    const created = await api()
      .post('/api/v1/products')
      .set(bearer(admin.token))
      .send({
        name: `Jeans ${uid()}`,
        sku: `jn-${uid()}`,
        category: 'Jeans',
        base_price: '2500.00',
        status: 'ACTIVE',
        ...extra,
      })
      .expect(201);
    const product = created.body.data as { slug: string; sku: string };
    await api()
      .put(`/api/v1/outlets/${outletSlug}/products/${product.slug}`)
      .set(bearer(admin.token))
      .send({})
      .expect(201);
    return product;
  };
  const adjust = (slug: string, body: Record<string, unknown>, token = manager.token) =>
    api().patch(stockPath(slug)).set(bearer(token)).send(body);

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
    ({ manager: otherManager } = await createOutletWithManager(admin.token));
  });

  describe('PATCH /outlets/:outletSlug/inventory/:productSlug', () => {
    it('adds and removes stock with relative changes', async () => {
      const product = await newAssigned();
      const added = await adjust(product.slug, { change: 24 }).expect(200);
      expect(added.body.data).toMatchObject({ product_slug: product.slug, quantity: 24 });
      const removed = await adjust(product.slug, { change: -4 }).expect(200);
      expect(removed.body.data.quantity).toBe(20);
    });

    it('never goes below zero (409) and leaves the stock unchanged', async () => {
      const product = await newAssigned();
      await adjust(product.slug, { change: 3 }).expect(200);
      const res = await adjust(product.slug, { change: -4 }).expect(409);
      expect(res.body.message).toMatch(/3 available/);
      const exact = await adjust(product.slug, { change: -3 }).expect(200);
      expect(exact.body.data.quantity).toBe(0);
    });

    it('sets the low stock threshold alone or with a change', async () => {
      const product = await newAssigned();
      const alone = await adjust(product.slug, { low_stock_threshold: 10 }).expect(200);
      expect(alone.body.data).toMatchObject({ quantity: 0, low_stock_threshold: 10 });
      const both = await adjust(product.slug, { change: 8, low_stock_threshold: 2 }).expect(200);
      expect(both.body.data).toMatchObject({ quantity: 8, low_stock_threshold: 2, low_stock: false });
    });

    it('validates the body', async () => {
      const product = await newAssigned();
      await adjust(product.slug, {}).expect(400);
      await adjust(product.slug, { change: 0 }).expect(400);
      await adjust(product.slug, { change: 1.5 }).expect(400);
      await adjust(product.slug, { change: 'many' }).expect(400);
      await adjust(product.slug, { low_stock_threshold: -1 }).expect(400);
    });

    it('404s for an unknown or unassigned product and an unknown outlet', async () => {
      await adjust('no-such-product', { change: 1 }).expect(404);
      const unassigned = await api()
        .post('/api/v1/products')
        .set(bearer(admin.token))
        .send({ name: `Loose ${uid()}`, sku: `ls-${uid()}`, category: 'Misc', base_price: 10 })
        .expect(201);
      await adjust(unassigned.body.data.slug, { change: 1 }).expect(404);
      await api()
        .patch(stockPath('whatever', 'no-such-outlet'))
        .set(bearer(admin.token))
        .send({ change: 1 })
        .expect(404);
    });

    it('does not restock a discontinued product but allows write-downs', async () => {
      const product = await newAssigned();
      await adjust(product.slug, { change: 10 }).expect(200);
      await api()
        .patch(`/api/v1/products/${product.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'DISCONTINUED' })
        .expect(200);
      await adjust(product.slug, { change: 5 }).expect(409);
      const down = await adjust(product.slug, { change: -10 }).expect(200);
      expect(down.body.data.quantity).toBe(0);
    });

    it('refuses a closed outlet', async () => {
      const closing = await createOutlet(admin.token, 'ACTIVE');
      const product = await newAssigned(closing.slug);
      await api()
        .patch(`/api/v1/outlets/${closing.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'CLOSED' })
        .expect(200);
      await api()
        .patch(stockPath(product.slug, closing.slug))
        .set(bearer(admin.token))
        .send({ change: 1 })
        .expect(409);
    });

    it('lets HQ adjust any outlet but keeps other outlets out', async () => {
      const product = await newAssigned();
      await adjust(product.slug, { change: 2 }, admin.token).expect(200);
      await adjust(product.slug, { change: 2 }, otherManager.token).expect(403);
      await api().patch(stockPath(product.slug)).send({ change: 1 }).expect(401);
    });

    it('needs inventory.manage, view alone is not enough', async () => {
      const viewer = await createOutletRole(manager.token, outlet.slug, `Viewer ${uid()}`, [
        'inventory.view',
      ]);
      const staff = await createStaff(manager.token, outlet.slug, [viewer.slug]);
      const product = await newAssigned();
      await adjust(product.slug, { change: 1 }, staff.token).expect(403);
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .set(bearer(staff.token))
        .expect(200);
    });

    it('stays correct under concurrent adjustments', async () => {
      const product = await newAssigned();
      await adjust(product.slug, { change: 10 }).expect(200);
      const results = await Promise.all(
        Array.from({ length: 25 }, () => adjust(product.slug, { change: -1 }))
      );
      expect(results.filter((r) => r.status === 200)).toHaveLength(10);
      expect(results.filter((r) => r.status === 409)).toHaveLength(15);
      const list = await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .query({ search: product.sku })
        .set(bearer(manager.token))
        .expect(200);
      expect(list.body.data[0].quantity).toBe(0);

      const adds = await Promise.all(
        Array.from({ length: 20 }, () => adjust(product.slug, { change: 3 }))
      );
      expect(adds.every((r) => r.status === 200)).toBe(true);
      const after = await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .query({ search: product.sku })
        .set(bearer(manager.token))
        .expect(200);
      expect(after.body.data[0].quantity).toBe(60);
    });
  });

  describe('GET /outlets/:outletSlug/inventory', () => {
    it('lists stock with search and the low stock filter', async () => {
      const low = await newAssigned();
      const fine = await newAssigned();
      await adjust(low.slug, { change: 2 }).expect(200);
      await adjust(fine.slug, { change: 50 }).expect(200);

      const lowRes = await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .query({ low_stock: 'yes', limit: 100 })
        .set(bearer(manager.token))
        .expect(200);
      const lowSlugs = lowRes.body.data.map((p: { product_slug: string }) => p.product_slug);
      expect(lowSlugs).toContain(low.slug);
      expect(lowSlugs).not.toContain(fine.slug);
      expect(lowRes.body.data.every((p: { low_stock: boolean }) => p.low_stock)).toBe(true);

      const okRes = await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .query({ low_stock: 'no', search: fine.sku })
        .set(bearer(manager.token))
        .expect(200);
      expect(okRes.body.data).toHaveLength(1);
      expect(okRes.body.data[0]).toMatchObject({ product_slug: fine.slug, quantity: 50 });
      expect(okRes.body.meta.totalItems).toBe(1);
    });

    it('pages through products with equal names without repeating or skipping any', async () => {
      const name = `Twin ${uid()}`;
      const made: string[] = [];
      for (let i = 0; i < 5; i += 1) made.push((await newAssigned(outlet.slug, { name })).slug);
      const seen: string[] = [];
      for (let page = 1; page <= 3; page += 1) {
        const res = await api()
          .get(`/api/v1/outlets/${outlet.slug}/inventory`)
          .query({ search: name, limit: 2, page })
          .set(bearer(manager.token))
          .expect(200);
        seen.push(...res.body.data.map((p: { product_slug: string }) => p.product_slug));
        expect(res.body.meta.totalItems).toBe(5);
      }
      expect(seen).toHaveLength(5);
      expect(new Set(seen)).toEqual(new Set(made));
    });

    it('only shows the outlet its own stock and rejects bad filters', async () => {
      const product = await newAssigned();
      const other = await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .set(bearer(otherManager.token))
        .expect(403);
      expect(other.body.status).toBe(403);
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .query({ low_stock: 'maybe' })
        .set(bearer(manager.token))
        .expect(400);
      const hq = await api()
        .get(`/api/v1/outlets/${outlet.slug}/inventory`)
        .query({ search: product.sku })
        .set(bearer(admin.token))
        .expect(200);
      expect(hq.body.data).toHaveLength(1);
      await api().get(`/api/v1/outlets/${outlet.slug}/inventory`).expect(401);
    });
  });
});
