import { sequelize } from '../../src/config/database.config';
import { api } from '../helpers/http';
import {
  bearer,
  createOutletWithManager,
  createSuperAdmin,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

describe('products', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];

  const body = (extra: Record<string, unknown> = {}): Record<string, any> => ({
    name: `Linen Shirt ${uid()}`,
    sku: `sku-${uid()}`,
    category: `Shirts ${uid()}`,
    base_price: '1850.00',
    ...extra,
  });
  const create = (extra: Record<string, unknown> = {}) =>
    api().post('/api/v1/products').set(bearer(admin.token)).send(body(extra));
  const setStatus = (slug: string, status: string) =>
    api()
      .patch(`/api/v1/products/${slug}/status`)
      .set(bearer(admin.token))
      .send({ status });

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ manager } = await createOutletWithManager(admin.token));
  });

  describe('POST /products', () => {
    it('creates an UPCOMING product with a slug, uppercase SKU and exact price', async () => {
      const input = body({ base_price: 1850.5, barcode: `bc-${uid()}` });
      const res = await api()
        .post('/api/v1/products')
        .set(bearer(admin.token))
        .send(input)
        .expect(201);
      const product = res.body.data;
      expect(product.status).toBe('UPCOMING');
      expect(product.sku).toBe(input.sku.toUpperCase());
      expect(product.slug).toMatch(/^linen-shirt-[a-f0-9]+$/);
      expect(product.base_price).toBe('1850.50');
      expect(product.barcode).toBe(input.barcode);
    });

    it('can start ACTIVE and allows a missing barcode and description', async () => {
      const res = await create({ status: 'ACTIVE' }).expect(201);
      expect(res.body.data.status).toBe('ACTIVE');
      expect(res.body.data.barcode).toBeNull();
      expect(res.body.data.description).toBeNull();
    });

    it('accepts prices as numbers or strings but never rounds', async () => {
      const whole = await create({ base_price: 1200 }).expect(201);
      expect(whole.body.data.base_price).toBe('1200.00');
      const text = await create({ base_price: '99.9' }).expect(201);
      expect(text.body.data.base_price).toBe('99.90');
      const free = await create({ base_price: 0 }).expect(201);
      expect(free.body.data.base_price).toBe('0.00');

      await create({ base_price: 10.999 }).expect(400);
      await create({ base_price: -5 }).expect(400);
      await create({ base_price: 'abc' }).expect(400);
    });

    it('rejects a duplicate SKU or barcode (409), SKU ignoring case', async () => {
      const first = await create({ barcode: `dup-${uid()}` }).expect(201);
      const sku = first.body.data.sku as string;

      const sameSku = await create({ sku: sku.toLowerCase() }).expect(409);
      expect(sameSku.body.message).toMatch(/sku/i);
      const sameBarcode = await create({ barcode: first.body.data.barcode }).expect(409);
      expect(sameBarcode.body.message).toMatch(/barcode/i);
    });

    it('gives the same name a numbered slug', async () => {
      const name = `Twin Tee ${uid()}`;
      const a = await create({ name }).expect(201);
      const b = await create({ name }).expect(201);
      expect(b.body.data.slug).toBe(`${a.body.data.slug}-2`);
    });

    it('validates required fields and formats (400)', async () => {
      const res = await api()
        .post('/api/v1/products')
        .set(bearer(admin.token))
        .send({ name: 'x', sku: 'bad sku!', category: '', base_price: 'free', status: 'DISCONTINUED' })
        .expect(400);
      expect(res.body.errors.length).toBeGreaterThanOrEqual(4);
    });

    it('is closed to outlet staff and anonymous callers', async () => {
      await api().post('/api/v1/products').set(bearer(manager.token)).send(body()).expect(403);
      await api().post('/api/v1/products').send(body()).expect(401);
    });
  });

  describe('reading', () => {
    it('gets one product and 404s for an unknown slug', async () => {
      const created = await create().expect(201);
      const res = await api()
        .get(`/api/v1/products/${created.body.data.slug}`)
        .set(bearer(admin.token))
        .expect(200);
      expect(res.body.data.sku).toBe(created.body.data.sku);
      await api().get('/api/v1/products/no-such-product').set(bearer(admin.token)).expect(404);
    });

    it('lists with search by name, SKU and barcode, plus a category filter and meta', async () => {
      const category = `Cat ${uid()}`;
      const barcode = `scan-${uid()}`;
      const a = (await create({ category, barcode }).expect(201)).body.data;
      await create({ category }).expect(201);
      await create().expect(201);

      const byCategory = await api()
        .get('/api/v1/products')
        .query({ category: category.toLowerCase(), limit: 1 })
        .set(bearer(admin.token))
        .expect(200);
      expect(byCategory.body.data).toHaveLength(1);
      expect(byCategory.body.meta).toEqual({ currentPage: 1, totalPages: 2, totalItems: 2 });

      for (const search of [a.name, a.sku, barcode]) {
        const res = await api()
          .get('/api/v1/products')
          .query({ search })
          .set(bearer(admin.token))
          .expect(200);
        expect(res.body.data.map((p: { slug: string }) => p.slug)).toContain(a.slug);
      }
    });

    it('hides DISCONTINUED products unless asked for', async () => {
      const product = (await create({ status: 'ACTIVE' }).expect(201)).body.data;
      await setStatus(product.slug, 'DISCONTINUED').expect(200);

      const hidden = await api()
        .get('/api/v1/products')
        .query({ search: product.sku })
        .set(bearer(admin.token))
        .expect(200);
      expect(hidden.body.data).toHaveLength(0);

      for (const status of ['all', 'DISCONTINUED']) {
        const shown = await api()
          .get('/api/v1/products')
          .query({ search: product.sku, status })
          .set(bearer(admin.token))
          .expect(200);
        expect(shown.body.data).toHaveLength(1);
      }
      await api()
        .get('/api/v1/products')
        .query({ status: 'bogus' })
        .set(bearer(admin.token))
        .expect(400);
    });
  });

  describe('GET /products/categories', () => {
    it('lists each category once, sorted, and is not mistaken for a slug', async () => {
      const a = `Zeta ${uid()}`;
      const b = `Alpha ${uid()}`;
      await create({ category: a }).expect(201);
      await create({ category: a }).expect(201);
      await create({ category: b }).expect(201);

      const res = await api()
        .get('/api/v1/products/categories')
        .set(bearer(admin.token))
        .expect(200);
      const list: string[] = res.body.data;
      expect(list.filter((name) => name === a)).toHaveLength(1);
      expect(list).toContain(b);
      expect(list.indexOf(b)).toBeLessThan(list.indexOf(a));
      expect([...list].sort()).toEqual(list);
    });

    it('is closed to outlet staff and anonymous callers', async () => {
      await api().get('/api/v1/products/categories').expect(401);
      await api()
        .get('/api/v1/products/categories')
        .set(bearer(manager.token))
        .expect(403);
    });
  });

  describe('PATCH /products/:productSlug', () => {
    it('edits fields but never the slug or SKU', async () => {
      const product = (await create().expect(201)).body.data;
      const res = await api()
        .patch(`/api/v1/products/${product.slug}`)
        .set(bearer(admin.token))
        .send({
          name: 'Renamed Shirt',
          base_price: '2100.00',
          category: 'Outerwear',
          description: 'Soft linen',
          sku: 'CHANGED-1',
        })
        .expect(200);
      expect(res.body.data.name).toBe('Renamed Shirt');
      expect(res.body.data.base_price).toBe('2100.00');
      expect(res.body.data.description).toBe('Soft linen');
      expect(res.body.data.slug).toBe(product.slug);
      expect(res.body.data.sku).toBe(product.sku);
    });

    it('sets and clears a barcode, and 409s on another products barcode', async () => {
      const other = (await create({ barcode: `own-${uid()}` }).expect(201)).body.data;
      const product = (await create().expect(201)).body.data;
      const path = `/api/v1/products/${product.slug}`;

      const set = await api()
        .patch(path)
        .set(bearer(admin.token))
        .send({ barcode: `new-${uid()}` })
        .expect(200);
      expect(set.body.data.barcode).toMatch(/^new-/);
      await api().patch(path).set(bearer(admin.token)).send({ barcode: other.barcode }).expect(409);
      const cleared = await api()
        .patch(path)
        .set(bearer(admin.token))
        .send({ barcode: null })
        .expect(200);
      expect(cleared.body.data.barcode).toBeNull();
    });

    it('requires a change, validates, and is closed to staff', async () => {
      const product = (await create().expect(201)).body.data;
      const path = `/api/v1/products/${product.slug}`;
      await api().patch(path).set(bearer(admin.token)).send({}).expect(400);
      await api().patch(path).set(bearer(admin.token)).send({ base_price: -1 }).expect(400);
      await api().patch(path).set(bearer(manager.token)).send({ name: 'Hack' }).expect(403);
      await api()
        .patch('/api/v1/products/no-such-product')
        .set(bearer(admin.token))
        .send({ name: 'Ghost' })
        .expect(404);
    });
  });

  describe('status lifecycle', () => {
    it('walks UPCOMING -> ACTIVE -> INACTIVE -> ACTIVE -> DISCONTINUED', async () => {
      const product = (await create().expect(201)).body.data;
      for (const status of ['ACTIVE', 'INACTIVE', 'ACTIVE', 'DISCONTINUED']) {
        const res = await setStatus(product.slug, status).expect(200);
        expect(res.body.data.status).toBe(status);
      }
    });

    it('refuses moves outside the lifecycle (409)', async () => {
      const upcoming = (await create().expect(201)).body.data;
      await setStatus(upcoming.slug, 'INACTIVE').expect(409);
      await setStatus(upcoming.slug, 'UPCOMING').expect(409);

      const retired = (await create().expect(201)).body.data;
      await setStatus(retired.slug, 'DISCONTINUED').expect(200);
      await setStatus(retired.slug, 'ACTIVE').expect(409);
    });

    it('rejects an unknown status (400) and staff callers (403)', async () => {
      const product = (await create().expect(201)).body.data;
      await setStatus(product.slug, 'DELETED').expect(400);
      await api()
        .patch(`/api/v1/products/${product.slug}/status`)
        .set(bearer(manager.token))
        .send({ status: 'ACTIVE' })
        .expect(403);
    });
  });
});
