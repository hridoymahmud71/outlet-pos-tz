import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { OutletSummary } from '@/types/api';
import { hqSession, openApp, outletSession, server, setupTestServer, signIn } from '../helpers/app';

setupTestServer();

const day = (n: number) => `2026-01-${String(n).padStart(2, '0')}`;

/** Fourteen days with two busy ones: 1,000.00 on the 3rd and 2,700.00 on the 9th. */
const summary = (over: Partial<OutletSummary> = {}): OutletSummary => ({
  outlet: { slug: 'gulshan', name: 'Gulshan' },
  from: day(1),
  to: day(14),
  total_revenue: '3700.00',
  total_units: 5,
  days: Array.from({ length: 14 }, (_, i) => ({
    date: day(i + 1),
    revenue: i === 2 ? '1000.00' : i === 8 ? '2700.00' : '0.00',
    units: i === 2 ? 2 : i === 8 ? 3 : 0,
  })),
  top_products: [
    { rank: 1, product_slug: 'basic-tee', sku: 'TEE-BAS', name: 'Basic Tee', quantity: 3, revenue: '1950.00' },
    { rank: 2, product_slug: 'oxford-shirt', sku: 'SHT-OXF', name: 'Oxford Shirt', quantity: 2, revenue: '3300.00' },
  ],
  ...over,
});

const meta = { cached: false, generated_at: '2026-02-03T10:00:00Z' };
const ok = (data: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });

const replies = (first: OutletSummary = summary(), afterRefresh: OutletSummary = first) => {
  const calls: URLSearchParams[] = [];
  server.use(
    http.get('*/api/v1/outlets/gulshan/reports/summary', ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      return ok(params.get('fresh') === 'yes' ? afterRefresh : first);
    })
  );
  return calls;
};

const open = async (path = '/outlet/gulshan/summary', permissions = ['outlet.reports.view']) => {
  signIn(outletSession(permissions));
  return openApp(path);
};

const spanInDays = (params: URLSearchParams) =>
  (new Date(`${params.get('to')}T00:00:00`).getTime() - new Date(`${params.get('from')}T00:00:00`).getTime()) / 86_400_000 + 1;

describe('outlet summary', () => {
  it('shows the four headline numbers, the daily chart and the best sellers', async () => {
    replies();
    await open();
    expect(await screen.findByText('Best day')).toBeInTheDocument();
    const cards = within(screen.getByText('Units sold').closest('.stat-card')!.parentElement!);
    expect(cards.getByText(/3,700\.00/)).toBeInTheDocument(); // revenue
    expect(cards.getByText('5')).toBeInTheDocument(); // units
    expect(cards.getByText('9 Jan')).toBeInTheDocument(); // best day
    expect(cards.getByText(/2,700\.00/)).toBeInTheDocument();
    expect(cards.getByText(/264\.29/)).toBeInTheDocument(); // 3,700 over 14 days
    // The chart library loads on demand, which is slow when many test files run at once.
    expect(
      await screen.findByRole('img', { name: 'Line chart of daily revenue by outlet' }, { timeout: 12_000 })
    ).toBeInTheDocument();
    const best = within(screen.getByRole('table'));
    expect(best.getByText('Basic Tee')).toBeInTheDocument();
    expect(best.getByText('SHT-OXF')).toBeInTheDocument();
    expect(document.title).toBe('Summary · OutletPOS');
  });

  it('asks for the last 14 days and switches the range through the address bar', async () => {
    const calls = replies();
    const router = await open();
    await screen.findByText('Best day');
    expect(spanInDays(calls[0]!)).toBe(14);
    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    await waitFor(() => expect(spanInDays(calls.at(-1)!)).toBe(30));
    expect(router.state.location.search).toMatchObject({ days: 30 });
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ignores an invalid range in the address bar', async () => {
    const calls = replies();
    await open('/outlet/gulshan/summary?days=99');
    await screen.findByText('Best day');
    expect(spanInDays(calls[0]!)).toBe(14);
  });

  it('recomputes on the server when Refresh is pressed and shows the new numbers', async () => {
    const calls = replies(summary(), summary({ total_units: 9, total_revenue: '5000.00' }));
    await open();
    await screen.findByText('Best day');
    await userEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    await waitFor(() => expect(calls.some((params) => params.get('fresh') === 'yes')).toBe(true));
    expect(await screen.findByText(/5,000\.00/)).toBeInTheDocument();
  });

  it('says there are no sales yet instead of showing misleading numbers', async () => {
    replies(
      summary({
        total_revenue: '0.00',
        total_units: 0,
        days: summary().days.map((d) => ({ ...d, revenue: '0.00', units: 0 })),
        top_products: [],
      })
    );
    await open();
    expect(await screen.findByText('No sales yet')).toBeInTheDocument();
    expect(screen.getByText('No sales in this period.')).toBeInTheDocument();
  });

  it('shows the server message when the numbers cannot be loaded', async () => {
    server.use(
      http.get('*/api/v1/outlets/gulshan/reports/summary', () =>
        HttpResponse.json({ status: 409, message: 'Reports are being rebuilt' }, { status: 409 })
      )
    );
    await open();
    expect(await screen.findByText('Reports are being rebuilt')).toBeInTheDocument();
  });
});

describe('outlet summary: who can open it', () => {
  it('is in the menu after Inventory for staff who may view the outlet reports', async () => {
    replies();
    await open('/outlet/gulshan/summary', ['pos.sell', 'sales.view', 'inventory.view', 'outlet.reports.view']);
    await screen.findByText('Best day');
    const nav = within(screen.getByRole('complementary', { name: 'Main menu' }));
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Point of sale',
      'Sales',
      'Inventory',
      'Summary',
    ]);
  });

  it('keeps staff without outlet.reports.view out', async () => {
    signIn(outletSession(['pos.sell']));
    expect((await openApp('/outlet/gulshan/summary')).state.location.pathname).toBe('/forbidden');
  });

  it('lets an HQ report viewer in, once they may enter outlets', async () => {
    replies();
    signIn(hqSession(['reports.view_all', 'outlets.access']));
    const router = await openApp('/outlet/gulshan/summary');
    expect(await screen.findByText('Best day')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/outlet/gulshan/summary');
  });

  it('keeps an HQ user without outlets.access out, even with reports.view_all', async () => {
    signIn(hqSession(['reports.view_all']));
    expect((await openApp('/outlet/gulshan/summary')).state.location.pathname).toBe('/forbidden');
  });

  it('keeps an outlet user out of another outlet', async () => {
    signIn(outletSession(['outlet.reports.view']));
    expect((await openApp('/outlet/dhanmondi/summary')).state.location.pathname).toBe('/forbidden');
  });
});
