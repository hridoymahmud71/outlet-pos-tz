import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { hqSession, openApp, server, signIn, setupTestServer } from '../helpers/app';

setupTestServer();

const meta = { cached: false, generated_at: '2026-02-03T10:00:00Z' };
const ok = (data: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });

const revenue = {
  from: '2026-01-20',
  to: '2026-02-02',
  total_revenue: '12500.00',
  total_units: 9,
  outlets: [
    { outlet_slug: 'gulshan', outlet_name: 'Gulshan', revenue: '9000.00', units: 6 },
    { outlet_slug: 'dhanmondi', outlet_name: 'Dhanmondi', revenue: '3500.00', units: 3 },
  ],
};

const product = (rank: number, name: string) => ({
  rank,
  product_slug: name.toLowerCase().replace(/ /g, '-'),
  sku: `SKU-${rank}`,
  name,
  quantity: 4,
  revenue: '2600.00',
});

const top = {
  from: '2026-01-20',
  to: '2026-02-02',
  limit: 5,
  outlets: [
    { outlet_slug: 'gulshan', outlet_name: 'Gulshan', products: [product(1, 'Basic Tee M Black')] },
    { outlet_slug: 'dhanmondi', outlet_name: 'Dhanmondi', products: [] },
  ],
};

const summary = (slug: string, name: string) => ({
  outlet: { slug, name },
  from: '2026-01-20',
  to: '2026-02-02',
  total_revenue: '1.00',
  total_units: 1,
  days: [{ date: '2026-02-02', revenue: '1.00', units: 1 }],
  top_products: [],
});

const replies = () => {
  const calls: URLSearchParams[] = [];
  server.use(
    http.get('*/api/v1/reports/revenue-by-outlet', ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return ok(revenue);
    }),
    http.get('*/api/v1/reports/top-products', () => ok(top)),
    http.get('*/api/v1/outlets/:slug/reports/summary', ({ params }) =>
      ok(summary(String(params.slug), String(params.slug)))
    )
  );
  return calls;
};

const openDashboard = async (path = '/hq/dashboard') => {
  signIn(hqSession(['reports.view_all']));
  return openApp(path);
};

describe('HQ dashboard', () => {
  it('shows the totals, the best outlet and the revenue table', async () => {
    replies();
    await openDashboard();
    expect(await screen.findByText('Best outlet')).toBeInTheDocument();
    const cards = within(screen.getByText('Units sold').closest('.stat-card')!.parentElement!);
    expect(cards.getByText('9')).toBeInTheDocument();
    expect(cards.getByText('Gulshan')).toBeInTheDocument();
    const table = within(await screen.findByRole('table', { name: 'Revenue by outlet' }));
    expect(table.getByText('Dhanmondi')).toBeInTheDocument();
    expect(document.title).toBe('Dashboard · OutletPOS');
  });

  it('lists the best sellers of each outlet, and says when an outlet has none', async () => {
    replies();
    await openDashboard();
    expect(await screen.findByText('Basic Tee M Black')).toBeInTheDocument();
    expect(screen.getByText('No sales in this period.')).toBeInTheDocument();
  });

  it('asks for the last 14 days by default and switches the range through the address bar', async () => {
    const calls = replies();
    const router = await openDashboard();
    await screen.findByText('Best outlet');
    const days = (params: URLSearchParams) =>
      (new Date(params.get('to')! + 'T00:00:00').getTime() - new Date(params.get('from')! + 'T00:00:00').getTime()) /
        86_400_000 +
      1;
    expect(days(calls[0]!)).toBe(14);
    await userEvent.click(screen.getByRole('button', { name: '30 days' }));
    await waitFor(() => expect(days(calls.at(-1)!)).toBe(30));
    expect(router.state.location.search).toMatchObject({ days: 30 });
    expect(screen.getByRole('button', { name: '30 days' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('ignores an invalid range in the address bar', async () => {
    const calls = replies();
    await openDashboard('/hq/dashboard?days=99');
    await screen.findByText('Best outlet');
    const from = new Date(calls[0]!.get('from')! + 'T00:00:00').getTime();
    const to = new Date(calls[0]!.get('to')! + 'T00:00:00').getTime();
    expect((to - from) / 86_400_000 + 1).toBe(14);
  });

  describe('with more than five outlets', () => {
    const many = ['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo', 'Foxtrot', 'Golf'].map((name, index) => ({
      outlet_slug: name.toLowerCase(),
      outlet_name: name,
      revenue: `${(7 - index) * 1000}.00`,
      units: 7 - index,
    }));

    const manyReplies = () => {
      const summarised: string[] = [];
      server.use(
        http.get('*/api/v1/reports/revenue-by-outlet', () =>
          ok({ ...revenue, total_revenue: '28000.00', total_units: 28, outlets: many })
        ),
        http.get('*/api/v1/reports/top-products', () =>
          ok({
            ...top,
            outlets: many.map((outlet) => ({
              outlet_slug: outlet.outlet_slug,
              outlet_name: outlet.outlet_name,
              products: [],
            })),
          })
        ),
        http.get('*/api/v1/outlets/:slug/reports/summary', ({ params }) => {
          summarised.push(String(params.slug));
          return ok(summary(String(params.slug), String(params.slug)));
        })
      );
      return summarised;
    };

    it('draws only the five best outlets and adds the rest up in one row', async () => {
      manyReplies();
      await openDashboard();
      const table = within(await screen.findByRole('table', { name: 'Revenue by outlet' }));
      expect(table.getAllByRole('row')).toHaveLength(1 + 5 + 1); // header, five outlets, one "other" row
      expect(table.getByText('Alpha')).toBeInTheDocument();
      expect(table.queryByText('Foxtrot')).not.toBeInTheDocument();
      const others = within(table.getByText('Other outlets (2)').closest('tr')!);
      expect(others.getByText('3')).toBeInTheDocument(); // units: 2 + 1
      // Every section says it shows the top five, so nobody mistakes it for the full list.
      expect(screen.getByText(/Top 5 outlets by revenue in this period\. The other 2 are added up/)).toBeInTheDocument();
      expect(screen.getByText(/Top 5 outlets by revenue in this period \(2 more not drawn\)/)).toBeInTheDocument();
      expect(screen.getByText(/For the top 5 outlets by revenue/)).toBeInTheDocument();
    });

    it('shows best sellers and loads daily revenue for the five best outlets only', async () => {
      const summarised = manyReplies();
      await openDashboard();
      await screen.findByRole('table', { name: 'Revenue by outlet' });
      await waitFor(() => expect(summarised).toHaveLength(5));
      expect([...summarised].sort()).toEqual(['alpha', 'bravo', 'charlie', 'delta', 'echo']);
      const panels = await screen.findAllByRole('heading', { level: 4 });
      expect(panels.map((heading) => heading.textContent)).toEqual(['Alpha', 'Bravo', 'Charlie', 'Delta', 'Echo']);
    });

    it('still says "top 5" with five outlets or fewer, but never mentions outlets left out', async () => {
      replies();
      await openDashboard();
      await screen.findByRole('table', { name: 'Revenue by outlet' });
      // The revenue and the daily chart sections both say it; the best-sellers section words it differently.
      expect(screen.getAllByText('Top 5 outlets by revenue in this period.')).toHaveLength(2);
      expect(screen.getByText('For the top 5 outlets by revenue in this period.')).toBeInTheDocument();
      expect(screen.queryByText(/added up as/)).not.toBeInTheDocument();
      expect(screen.queryByText(/more not drawn/)).not.toBeInTheDocument();
    });
  });

  it('recomputes on the server when Refresh is pressed', async () => {
    const calls = replies();
    await openDashboard();
    await screen.findByText('Best outlet');
    await userEvent.click(screen.getByRole('button', { name: /Refresh/ }));
    await waitFor(() => expect(calls.some((params) => params.get('fresh') === 'yes')).toBe(true));
  });

  it('says there are no sales yet when every outlet is at zero', async () => {
    server.use(
      http.get('*/api/v1/reports/revenue-by-outlet', () =>
        ok({
          ...revenue,
          total_revenue: '0.00',
          total_units: 0,
          outlets: revenue.outlets.map((outlet) => ({ ...outlet, revenue: '0.00', units: 0 })),
        })
      ),
      http.get('*/api/v1/reports/top-products', () => ok(top)),
      http.get('*/api/v1/outlets/:slug/reports/summary', ({ params }) => ok(summary(String(params.slug), 'x')))
    );
    await openDashboard();
    expect(await screen.findByText('No sales yet')).toBeInTheDocument();
  });

  it('shows the server message when the reports fail', async () => {
    server.use(
      http.get('*/api/v1/reports/revenue-by-outlet', () =>
        HttpResponse.json({ status: 403, message: 'You cannot view reports' }, { status: 403 })
      )
    );
    await openDashboard();
    expect(await screen.findByText('You cannot view reports')).toBeInTheDocument();
  });

  it('keeps people without the reports permission out', async () => {
    signIn(hqSession(['catalog.manage']));
    const router = await openApp('/hq/dashboard');
    expect(router.state.location.pathname).toBe('/forbidden');
  });
});
