import { sequelize } from '../../src/config/database.config';
import { Outlet, OutletInventory, Product } from '../../src/models';
import { api } from '../helpers/http';
import {
  bearer,
  createOutlet,
  createOutletWithManager,
  createSuperAdmin,
  uid,
} from '../helpers/factory';

afterAll(() => sequelize.close());

describe('outlet products and catalog', () => {
  let admin: Awaited<ReturnType<typeof createSuperAdmin>>;
  let outlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let manager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];
  let otherOutlet: Awaited<ReturnType<typeof createOutletWithManager>>['outlet'];
  let otherManager: Awaited<ReturnType<typeof createOutletWithManager>>['manager'];

  const newProduct = async (extra: Record<string, unknown> = {}) => {
    const res = await api()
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
      .expect(201);
    return res.body.data as { slug: string; sku: string; name: string };
  };
  const assign = (
    productSlug: string,
    body: Record<string, unknown> = {},
    outletSlug = outlet.slug
  ) =>
    api()
      .put(`/api/v1/outlets/${outletSlug}/products/${productSlug}`)
      .set(bearer(admin.token))
      .send(body);
  const catalog = (token: string, query: Record<string, unknown> = {}, slug = outlet.slug) =>
    api().get(`/api/v1/outlets/${slug}/catalog`).query(query).set(bearer(token));
  const setStock = async (productSlug: string, quantity: number) => {
    const product = await Product.findOne({ where: { slug: productSlug } });
    const outletRow = await Outlet.findOne({ where: { slug: outlet.slug } });
    await OutletInventory.update(
      { quantity },
      { where: { outlet_id: outletRow!.id, product_id: product!.id } }
    );
  };

  beforeAll(async () => {
    admin = await createSuperAdmin();
    ({ outlet, manager } = await createOutletWithManager(admin.token));
    ({ outlet: otherOutlet, manager: otherManager } = await createOutletWithManager(admin.token));
  });

  describe('PUT /outlets/:outletSlug/products/:productSlug', () => {
    it('assigns a product with a stock row of 0 and the base price', async () => {
      const product = await newProduct();
      const res = await assign(product.slug).expect(201);
      expect(res.body.data).toMatchObject({
        product_slug: product.slug,
        base_price: '1000.00',
        price_override: null,
        effective_price: '1000.00',
        is_active: true,
        quantity: 0,
        low_stock_threshold: 5,
        clearance: false,
      });
    });

    it('sets and later clears a price override, keeping stock', async () => {
      const product = await newProduct();
      await assign(product.slug).expect(201);
      await setStock(product.slug, 12);

      const priced = await assign(product.slug, { price_override: 899.5 }).expect(200);
      expect(priced.body.data.price_override).toBe('899.50');
      expect(priced.body.data.effective_price).toBe('899.50');
      expect(priced.body.data.quantity).toBe(12);

      const cleared = await assign(product.slug, { price_override: null }).expect(200);
      expect(cleared.body.data.effective_price).toBe('1000.00');
      expect(cleared.body.data.quantity).toBe(12);
    });

    it('validates the body and the slugs', async () => {
      const product = await newProduct();
      await assign(product.slug, { price_override: -1 }).expect(400);
      await assign(product.slug, { price_override: 10.999 }).expect(400);
      await assign(product.slug, { is_active: 'maybe' }).expect(400);
      await assign('no-such-product').expect(404);
      await assign(product.slug, {}, 'no-such-outlet').expect(404);
    });

    it('refuses a new assignment of a discontinued product but lets an existing one change', async () => {
      const fresh = await newProduct();
      await api()
        .patch(`/api/v1/products/${fresh.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'DISCONTINUED' })
        .expect(200);
      await assign(fresh.slug).expect(409);

      const existing = await newProduct();
      await assign(existing.slug).expect(201);
      await api()
        .patch(`/api/v1/products/${existing.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'DISCONTINUED' })
        .expect(200);
      await assign(existing.slug, { price_override: 500 }).expect(200);
    });

    it('refuses a closed outlet', async () => {
      const closed = await createOutlet(admin.token, 'ACTIVE');
      await api()
        .patch(`/api/v1/outlets/${closed.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'CLOSED' })
        .expect(200);
      const product = await newProduct();
      await assign(product.slug, {}, closed.slug).expect(409);
    });

    it('is HQ only', async () => {
      const product = await newProduct();
      await api()
        .put(`/api/v1/outlets/${outlet.slug}/products/${product.slug}`)
        .set(bearer(manager.token))
        .send({})
        .expect(403);
      await api()
        .put(`/api/v1/outlets/${outlet.slug}/products/${product.slug}`)
        .send({})
        .expect(401);
    });
  });

  describe('GET /outlets/:outletSlug/products', () => {
    it('lists every assignment including switched-off ones, with search', async () => {
      const on = await newProduct();
      const off = await newProduct({ status: 'UPCOMING' });
      await assign(on.slug).expect(201);
      await assign(off.slug, { is_active: false }).expect(201);

      const res = await api()
        .get(`/api/v1/outlets/${outlet.slug}/products`)
        .query({ search: off.sku })
        .set(bearer(admin.token))
        .expect(200);
      expect(res.body.data.map((p: { product_slug: string }) => p.product_slug)).toEqual([
        off.slug,
      ]);
      expect(res.body.meta.totalItems).toBe(1);

      const all = await api()
        .get(`/api/v1/outlets/${outlet.slug}/products`)
        .query({ limit: 100 })
        .set(bearer(admin.token))
        .expect(200);
      const slugs = all.body.data.map((p: { product_slug: string }) => p.product_slug);
      expect(slugs).toEqual(expect.arrayContaining([on.slug, off.slug]));
    });

    it('is closed to outlet managers', async () => {
      await api()
        .get(`/api/v1/outlets/${outlet.slug}/products`)
        .set(bearer(manager.token))
        .expect(403);
    });
  });

  describe('GET /outlets/:outletSlug/catalog', () => {
    it('shows only sellable products to the outlet', async () => {
      const sellable = await newProduct();
      const inactive = await newProduct({ status: 'ACTIVE' });
      const upcoming = await newProduct({ status: 'UPCOMING' });
      const switchedOff = await newProduct();
      for (const p of [sellable, inactive, upcoming, switchedOff]) {
        await assign(p.slug, p === switchedOff ? { is_active: false } : {}).expect(201);
      }
      await api()
        .patch(`/api/v1/products/${inactive.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'INACTIVE' })
        .expect(200);

      const res = await catalog(manager.token, { limit: 100 }).expect(200);
      const slugs = res.body.data.map((p: { product_slug: string }) => p.product_slug);
      expect(slugs).toContain(sellable.slug);
      expect(slugs).not.toContain(inactive.slug);
      expect(slugs).not.toContain(upcoming.slug);
      expect(slugs).not.toContain(switchedOff.slug);
    });

    it('shows a discontinued product only while it has stock, flagged as clearance', async () => {
      const product = await newProduct();
      await assign(product.slug).expect(201);
      await setStock(product.slug, 3);
      await api()
        .patch(`/api/v1/products/${product.slug}/status`)
        .set(bearer(admin.token))
        .send({ status: 'DISCONTINUED' })
        .expect(200);

      const withStock = await catalog(manager.token, { search: product.sku }).expect(200);
      expect(withStock.body.data).toHaveLength(1);
      expect(withStock.body.data[0]).toMatchObject({ clearance: true, quantity: 3 });

      await setStock(product.slug, 0);
      const soldOut = await catalog(manager.token, { search: product.sku }).expect(200);
      expect(soldOut.body.data).toHaveLength(0);
    });

    it('uses the outlet price, finds by name, SKU and barcode, filters by category, paginates', async () => {
      const barcode = `bar-${uid()}`;
      const category = `Cat ${uid()}`;
      const a = await newProduct({ barcode, category });
      const b = await newProduct({ category });
      await assign(a.slug, { price_override: 750 }).expect(201);
      await assign(b.slug).expect(201);

      for (const search of [a.name, a.sku, barcode]) {
        const res = await catalog(manager.token, { search }).expect(200);
        expect(res.body.data).toHaveLength(1);
        expect(res.body.data[0]).toMatchObject({
          product_slug: a.slug,
          base_price: '1000.00',
          effective_price: '750.00',
        });
      }
      const page = await catalog(manager.token, { category, limit: 1 }).expect(200);
      expect(page.body.data).toHaveLength(1);
      expect(page.body.meta).toEqual({ currentPage: 1, totalPages: 2, totalItems: 2 });
    });

    it('pages through products with equal names without repeating or skipping any', async () => {
      const category = `Same ${uid()}`;
      const name = `Twin ${uid()}`;
      const made: string[] = [];
      for (let i = 0; i < 5; i += 1) {
        const product = await newProduct({ name, category });
        await assign(product.slug).expect(201);
        made.push(product.slug);
      }
      const seen: string[] = [];
      for (let page = 1; page <= 3; page += 1) {
        const res = await catalog(manager.token, { category, limit: 2, page }).expect(200);
        seen.push(...res.body.data.map((p: { product_slug: string }) => p.product_slug));
        expect(res.body.meta.totalItems).toBe(5);
      }
      expect(seen).toHaveLength(5);
      expect(new Set(seen)).toEqual(new Set(made));
    });

    it('flags low stock at or below the threshold', async () => {
      const product = await newProduct();
      await assign(product.slug).expect(201);
      await setStock(product.slug, 5);
      const low = await catalog(manager.token, { search: product.sku }).expect(200);
      expect(low.body.data[0].low_stock).toBe(true);
      await setStock(product.slug, 6);
      const ok = await catalog(manager.token, { search: product.sku }).expect(200);
      expect(ok.body.data[0].low_stock).toBe(false);
    });

    describe('GET /outlets/:outletSlug/catalog/categories', () => {
      const categories = (token: string, slug = outlet.slug) =>
        api().get(`/api/v1/outlets/${slug}/catalog/categories`).set(bearer(token));

      it('lists the categories of what can be sold now, A to Z, and nothing else', async () => {
        const zed = `Zed ${uid()}`;
        const alpha = `Alpha ${uid()}`;
        const hidden = `Hidden ${uid()}`;
        const sold = `Soldout ${uid()}`;
        const a = await newProduct({ category: zed });
        const b = await newProduct({ category: alpha });
        const c = await newProduct({ category: hidden, status: 'UPCOMING' });
        const d = await newProduct({ category: sold });
        for (const p of [a, b, c, d]) await assign(p.slug).expect(201);
        await setStock(d.slug, 2);
        await api()
          .patch(`/api/v1/products/${d.slug}/status`)
          .set(bearer(admin.token))
          .send({ status: 'DISCONTINUED' })
          .expect(200);
        await setStock(d.slug, 0); // clearance with no stock left is not sellable

        const res = await categories(manager.token).expect(200);
        const list = res.body.data as string[];
        expect(list).toEqual([...list].sort((x, y) => x.localeCompare(y)));
        expect(list).toContain(alpha);
        expect(list).toContain(zed);
        expect(list.indexOf(alpha)).toBeLessThan(list.indexOf(zed));
        expect(list).not.toContain(hidden);
        expect(list).not.toContain(sold);
        expect(new Set(list).size).toBe(list.length);
      });

      it('shows an outlet only its own categories, and needs catalog.view', async () => {
        const own = `Own ${uid()}`;
        const p = await newProduct({ category: own });
        await assign(p.slug).expect(201);
        expect((await categories(manager.token).expect(200)).body.data).toContain(own);
        expect((await categories(otherManager.token, otherOutlet.slug).expect(200)).body.data).not.toContain(own);
        await categories(otherManager.token).expect(403);
        await categories(admin.token).expect(200);
        await api().get(`/api/v1/outlets/${outlet.slug}/catalog/categories`).expect(401);
        await categories(manager.token, 'no-such-outlet').expect(404);
      });
    });

    it('is scoped: other outlets are 403, HQ can read any, anonymous is 401', async () => {
      await catalog(otherManager.token).expect(403);
      await catalog(admin.token).expect(200);
      await api().get(`/api/v1/outlets/${outlet.slug}/catalog`).expect(401);
      await catalog(manager.token, {}, 'no-such-outlet').expect(404);
    });

    it('does not show products assigned to another outlet', async () => {
      const product = await newProduct();
      await assign(product.slug).expect(201);
      const res = await catalog(
        otherManager.token,
        { search: product.sku },
        otherOutlet.slug
      ).expect(200);
      expect(res.body.data).toHaveLength(0);
    });
  });
});
