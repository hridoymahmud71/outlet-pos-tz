import { http, HttpResponse } from 'msw';
import type { Sale } from '@/types/api';

export const sale = (over: Partial<Sale> = {}): Sale => ({
  receipt_no: 1,
  receipt_code: 'GUL-000001',
  status: 'COMPLETED',
  payment_method: 'CASH',
  total_amount: '1300.00',
  created_at: '2026-02-03T10:00:00Z',
  cashier: { username: 'gulshan-cashier', name: 'Gulshan Cashier' },
  voided_at: null,
  voided_by: null,
  void_reason: null,
  items: [
    { product_slug: 'basic-tee', sku: 'TEE-BAS-M', name: 'Basic Tee', quantity: 2, unit_price: '650.00', line_total: '1300.00' },
  ],
  ...over,
});

/** Sales numbered 1..count, as the server lists them (without lines). */
export const manySales = (count: number): Sale[] =>
  Array.from({ length: count }, (_, i) =>
    sale({
      receipt_no: i + 1,
      receipt_code: `GUL-${String(i + 1).padStart(6, '0')}`,
      payment_method: i % 2 ? 'CARD' : 'CASH',
      total_amount: `${(i + 1) * 100}.00`,
      items: undefined,
    })
  );

/**
 * Answers the sales of one outlet like the real server: newest receipt first, filters for status,
 * payment, days and search (a receipt code or number), paging with totals, one receipt with its
 * lines, and void. `sales` is read and changed in place, so a void is visible on the next request.
 */
export const salesHandlers = (sales: Sale[], outletSlug = 'gulshan') => {
  const calls: URLSearchParams[] = [];
  const voids: { receiptNo: number; reason: string }[] = [];
  const ok = (data: unknown, meta?: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });

  const handlers = [
    http.get(`*/api/v1/outlets/${outletSlug}/sales`, ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      const status = params.get('status');
      const payment = params.get('payment_method');
      const search = params.get('search')?.trim().toLowerCase();
      const from = params.get('from');
      const to = params.get('to');
      const limit = Number(params.get('limit') ?? 20);
      const page = Number(params.get('page') ?? 1);
      const matching = sales
        .filter((s) => !status || s.status === status)
        .filter((s) => !payment || s.payment_method === payment)
        .filter((s) => !from || s.created_at.slice(0, 10) >= from)
        .filter((s) => !to || s.created_at.slice(0, 10) <= to)
        .filter(
          (s) => !search || s.receipt_code.toLowerCase().includes(search) || String(s.receipt_no) === search
        )
        .sort((a, b) => b.receipt_no - a.receipt_no);
      return ok(
        // The list has no lines (a missing field is dropped from the JSON); the receipt endpoint has them.
        matching.slice((page - 1) * limit, page * limit).map((s) => ({ ...s, items: undefined })),
        { currentPage: page, totalPages: Math.max(1, Math.ceil(matching.length / limit)), totalItems: matching.length }
      );
    }),
    http.get(`*/api/v1/outlets/${outletSlug}/sales/:receiptNo`, ({ params }) => {
      const found = sales.find((s) => s.receipt_no === Number(params.receiptNo));
      return found
        ? ok(found)
        : HttpResponse.json({ status: 404, message: 'Sale not found' }, { status: 404 });
    }),
    http.post(`*/api/v1/outlets/${outletSlug}/sales/:receiptNo/void`, async ({ params, request }) => {
      const index = sales.findIndex((s) => s.receipt_no === Number(params.receiptNo));
      if (index === -1) return HttpResponse.json({ status: 404, message: 'Sale not found' }, { status: 404 });
      if (sales[index]!.status === 'VOIDED') {
        return HttpResponse.json({ status: 409, message: 'This sale is already VOIDED' }, { status: 409 });
      }
      const { reason } = (await request.json()) as { reason: string };
      voids.push({ receiptNo: Number(params.receiptNo), reason });
      sales[index] = {
        ...sales[index]!,
        status: 'VOIDED',
        voided_at: '2026-02-03T11:00:00Z',
        voided_by: { username: 'gulshan-manager', name: 'Gulshan Manager' },
        void_reason: reason,
      };
      return ok(sales[index]);
    }),
  ];
  return { handlers, calls, voids };
};
