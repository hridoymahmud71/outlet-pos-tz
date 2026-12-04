import { http, HttpResponse } from 'msw';
import type { StockItem } from '@/types/api';

export const stockItem = (over: Partial<StockItem> = {}): StockItem => {
  const merged: StockItem = {
    product_slug: 'basic-tee',
    sku: 'TEE-BAS-M',
    name: 'Basic Tee',
    category: 'T-Shirts',
    product_status: 'ACTIVE',
    quantity: 12,
    low_stock_threshold: 5,
    low_stock: false,
    updated_at: '2026-02-03T10:00:00Z',
    ...over,
  };
  return { ...merged, low_stock: merged.quantity <= merged.low_stock_threshold };
};

/** Products named Product 001, 002 ... with plenty of stock. */
export const manyStock = (count: number): StockItem[] =>
  Array.from({ length: count }, (_, i) =>
    stockItem({
      product_slug: `product-${String(i + 1).padStart(3, '0')}`,
      sku: `SKU-${i + 1}`,
      name: `Product ${String(i + 1).padStart(3, '0')}`,
    })
  );

/**
 * Answers the outlet inventory like the real server: search by name or SKU, the low-stock filter, paging with
 * totals, and the stock change with its rules (never below zero, no restocking of a discontinued product).
 * `items` is changed in place, so a change shows on the next list request. `patches` records each request body.
 */
export const inventoryHandlers = (items: StockItem[], outletSlug = 'gulshan') => {
  const calls: URLSearchParams[] = [];
  const patches: { productSlug: string; body: { change?: number; low_stock_threshold?: number } }[] = [];
  const ok = (data: unknown, meta?: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });
  const refuse = (message: string) => HttpResponse.json({ status: 409, message }, { status: 409 });

  const handlers = [
    http.get(`*/api/v1/outlets/${outletSlug}/inventory`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      const search = params.get('search')?.trim().toLowerCase();
      const low = params.get('low_stock');
      const limit = Number(params.get('limit') ?? 20);
      const page = Number(params.get('page') ?? 1);
      const matching = items
        .filter((item) => !search || [item.name, item.sku].some((text) => text.toLowerCase().includes(search)))
        .filter((item) => !low || (low === 'yes') === item.low_stock)
        .sort((a, b) => a.name.localeCompare(b.name) || a.product_slug.localeCompare(b.product_slug));
      return ok(matching.slice((page - 1) * limit, page * limit), {
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(matching.length / limit)),
        totalItems: matching.length,
      });
    }),
    http.patch(`*/api/v1/outlets/${outletSlug}/inventory/:productSlug`, async ({ params, request }) => {
      const body = (await request.json()) as { change?: number; low_stock_threshold?: number };
      patches.push({ productSlug: String(params.productSlug), body });
      const index = items.findIndex((item) => item.product_slug === params.productSlug);
      if (index === -1) return HttpResponse.json({ status: 404, message: 'Product not found' }, { status: 404 });
      const current = items[index]!;
      const change = body.change ?? 0;
      if (change > 0 && current.product_status === 'DISCONTINUED') {
        return refuse('A discontinued product cannot be restocked');
      }
      if (current.quantity + change < 0) {
        return refuse(`Not enough stock: ${current.quantity} available, change would leave ${current.quantity + change}`);
      }
      items[index] = stockItem({
        ...current,
        quantity: current.quantity + change,
        low_stock_threshold: body.low_stock_threshold ?? current.low_stock_threshold,
        updated_at: '2026-02-03T12:00:00Z',
      });
      return ok(items[index]);
    }),
  ];
  return { handlers, calls, patches };
};
