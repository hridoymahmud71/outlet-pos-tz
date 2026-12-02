import { http, HttpResponse } from 'msw';
import type { OutletAssignment } from '@/types/api';

/**
 * Answers the outlet catalog like the real server does: search matches name, SKU or barcode,
 * the category filter is case-insensitive, results are ordered by name and paged with totals, and
 * the categories endpoint lists the distinct categories A to Z. `items` is read on every request,
 * so a test can change it (a sale lowering stock) between requests. `calls` records each catalog query.
 */
export const catalogHandlers = (items: OutletAssignment[], outletSlug = 'gulshan') => {
  const calls: URLSearchParams[] = [];
  const ok = (data: unknown, meta?: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });

  const handlers = [
    http.get(`*/api/v1/outlets/${outletSlug}/catalog/categories`, () =>
      ok([...new Set(items.map((item) => item.category))].sort((a, b) => a.localeCompare(b)))
    ),
    http.get(`*/api/v1/outlets/${outletSlug}/catalog`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      const search = params.get('search')?.toLowerCase();
      const category = params.get('category')?.toLowerCase();
      const limit = Number(params.get('limit') ?? 20);
      const page = Number(params.get('page') ?? 1);
      const matching = items
        .filter((item) => !category || item.category.toLowerCase() === category)
        .filter(
          (item) =>
            !search || [item.name, item.sku, item.barcode ?? ''].some((text) => text.toLowerCase().includes(search))
        )
        .sort((a, b) => a.name.localeCompare(b.name) || a.product_slug.localeCompare(b.product_slug));
      return ok(matching.slice((page - 1) * limit, page * limit), {
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(matching.length / limit)),
        totalItems: matching.length,
      });
    }),
  ];
  return { handlers, calls };
};
