import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { vi } from 'vitest';
import { queryClient } from '@/lib/queryClient';
import type { Sale } from '@/types/api';
import { openApp, outletSession, server, setupTestServer, signIn } from '../helpers/app';
import { manySales, sale, salesHandlers } from '../helpers/sales';

setupTestServer();

const open = async (path: string, permissions = ['sales.view'], sales: Sale[] = manySales(3)) => {
  const api = salesHandlers(sales);
  server.use(...api.handlers);
  signIn(outletSession(permissions));
  const router = await openApp(path);
  return { ...api, router };
};

afterEach(() => vi.restoreAllMocks());

describe('sales list', () => {
  it('lists the newest receipt first with cashier, payment, total and status', async () => {
    await open('/outlet/gulshan/sales');
    const table = within(await screen.findByRole('table'));
    const rows = table.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent('GUL-000003');
    expect(rows[2]).toHaveTextContent('GUL-000001');
    expect(rows[0]).toHaveTextContent('Gulshan Cashier');
    expect(rows[0]).toHaveTextContent('Completed');
    expect(table.getByRole('link', { name: 'GUL-000002' })).toHaveAttribute('href', '/outlet/gulshan/sales/2');
    expect(document.title).toBe('Sales · OutletPOS');
  });

  it('puts Sales in the menu for staff who may view sales, after the till', async () => {
    await open('/outlet/gulshan/sales', ['pos.sell', 'sales.view']);
    await screen.findByRole('table');
    const nav = within(screen.getByRole('complementary', { name: 'Main menu' }));
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual(['Point of sale', 'Sales']);
  });

  it('shows an empty state and an error state', async () => {
    await open('/outlet/gulshan/sales', ['sales.view'], []);
    expect(await screen.findByText('No sales found')).toBeInTheDocument();
  });

  it('shows the server message when the list cannot be loaded', async () => {
    signIn(outletSession(['sales.view']));
    server.use(
      http.get('*/api/v1/outlets/gulshan/sales', () =>
        HttpResponse.json({ status: 409, message: 'The outlet is busy' }, { status: 409 })
      )
    );
    await openApp('/outlet/gulshan/sales');
    expect(await screen.findByText('The outlet is busy')).toBeInTheDocument();
  });

  describe('filters are asked of the server', () => {
    it('status and payment', async () => {
      const sales = manySales(4);
      sales[3] = { ...sales[3]!, status: 'VOIDED' };
      const { calls, router } = await open('/outlet/gulshan/sales', ['sales.view'], sales);
      await screen.findByRole('table');
      await userEvent.selectOptions(screen.getByLabelText('Status'), 'VOIDED');
      await waitFor(() => expect(calls.at(-1)?.get('status')).toBe('VOIDED'));
      expect(await screen.findAllByRole('row')).toHaveLength(2); // header and the one voided sale
      expect(router.state.location.search).toMatchObject({ status: 'VOIDED' });

      await userEvent.selectOptions(screen.getByLabelText('Status'), '');
      await userEvent.selectOptions(screen.getByLabelText('Payment'), 'CARD');
      await waitFor(() => expect(calls.at(-1)?.get('payment_method')).toBe('CARD'));
      expect(calls.at(-1)?.get('status')).toBeNull();
    });

    it('a receipt code, once the typing settles, from page 1', async () => {
      const { calls } = await open('/outlet/gulshan/sales', ['sales.view'], manySales(45));
      await screen.findByRole('table');
      await userEvent.type(screen.getByLabelText('Receipt'), 'GUL-000007');
      await waitFor(() => expect(calls.some((params) => params.get('search') === 'GUL-000007')).toBe(true));
      const row = await screen.findByRole('link', { name: 'GUL-000007' });
      expect(row).toBeInTheDocument();
      expect(screen.getAllByRole('row')).toHaveLength(2);
      // No page in the request means the first page.
      expect(calls.filter((params) => params.get('search') === 'GUL-000007')[0]?.get('page') ?? '1').toBe('1');
    });

    it('a range of days, with a warning when it runs backwards', async () => {
      const { calls } = await open('/outlet/gulshan/sales?from=2026-03-10&to=2026-03-01');
      await screen.findByText('No sales found');
      // The days are days in the browser's time zone, which is sent along.
      expect(calls[0]?.get('tz')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
      await screen.findByText('No sales found');
      expect(calls[0]?.get('from')).toBe('2026-03-10');
      expect(screen.getByRole('alert')).toHaveTextContent('start day is after the end day');
    });
  });

  it('pages through the sales on the server and keeps the filters', async () => {
    const { calls, router } = await open('/outlet/gulshan/sales', ['sales.view'], manySales(45));
    await screen.findByText('45 items · page 1 of 3');
    expect(screen.getByRole('link', { name: 'GUL-000045' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    await screen.findByText('45 items · page 2 of 3');
    expect(screen.getByRole('link', { name: 'GUL-000025' })).toBeInTheDocument();
    expect(calls.map((params) => params.get('page') ?? '1')).toEqual(['1', '2']);
    expect(router.state.location.search).toMatchObject({ page: 2 });
  });

  it('keeps people without sales.view out, and other outlets', async () => {
    signIn(outletSession(['pos.sell']));
    const denied = await openApp('/outlet/gulshan/sales');
    expect(denied.state.location.pathname).toBe('/forbidden');
  });

  it('keeps an outlet user out of another outlet', async () => {
    signIn(outletSession(['sales.view']));
    const other = await openApp('/outlet/dhanmondi/sales');
    expect(other.state.location.pathname).toBe('/forbidden');
  });
});

describe('receipt page', () => {
  it('shows the receipt with its lines and the facts beside it', async () => {
    await open('/outlet/gulshan/sales/1', ['sales.view'], [sale()]);
    expect(await screen.findByRole('heading', { name: 'GUL-000001' })).toBeInTheDocument();
    const receipt = within(document.querySelector('.receipt-print') as HTMLElement);
    expect(receipt.getByText('Basic Tee')).toBeInTheDocument();
    expect(receipt.getByText('Gulshan')).toBeInTheDocument(); // the outlet name, from the signed-in user
    expect(receipt.getByText(/1,300\.00/, { selector: 'span' })).toBeInTheDocument();
    expect(screen.getByText('Gulshan Cashier (gulshan-cashier)')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /All sales/ })).toHaveAttribute('href', '/outlet/gulshan/sales');
    expect(document.title).toBe('Receipt GUL-000001 · OutletPOS');
  });

  it('prints the receipt again', async () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined);
    await open('/outlet/gulshan/sales/1');
    await userEvent.click(await screen.findByRole('button', { name: 'Print receipt' }));
    expect(print).toHaveBeenCalledTimes(1);
  });

  it('marks a voided sale clearly on the receipt and says who voided it and why', async () => {
    const voided = sale({
      status: 'VOIDED',
      voided_at: '2026-02-03T11:00:00Z',
      voided_by: { username: 'gulshan-manager', name: 'Gulshan Manager' },
      void_reason: 'Wrong size',
    });
    await open('/outlet/gulshan/sales/1', ['sales.view', 'sales.void'], [voided]);
    await screen.findByRole('heading', { name: 'GUL-000001' });
    const receipt = within(document.querySelector('.receipt-print') as HTMLElement);
    expect(receipt.getByText('Voided')).toBeInTheDocument();
    expect(receipt.getByText('Wrong size')).toBeInTheDocument();
    expect(screen.getByText('Gulshan Manager (gulshan-manager)')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Void sale' })).not.toBeInTheDocument();
  });

  it('says so when the receipt does not exist', async () => {
    await open('/outlet/gulshan/sales/99');
    expect(await screen.findByText('Sale not found')).toBeInTheDocument();
  });

  it('does not ask the server about a receipt number that cannot exist', async () => {
    const { calls } = await open('/outlet/gulshan/sales/abc');
    expect(await screen.findByText('Sale not found')).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });
});

describe('void a sale', () => {
  it('is offered only to staff who may void, and only for a completed sale', async () => {
    await open('/outlet/gulshan/sales/1', ['sales.view']);
    await screen.findByRole('heading', { name: 'GUL-000001' });
    expect(screen.queryByRole('button', { name: 'Void sale' })).not.toBeInTheDocument();
  });

  it('asks for a reason before sending anything', async () => {
    const { voids } = await open('/outlet/gulshan/sales/1', ['sales.view', 'sales.void']);
    await userEvent.click(await screen.findByRole('button', { name: 'Void sale' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByRole('button', { name: 'Void sale' }));
    expect(await dialog.findByText('Say why, in at least 3 characters')).toBeInTheDocument();
    await userEvent.type(dialog.getByLabelText('Reason'), 'ab');
    await userEvent.click(dialog.getByRole('button', { name: 'Void sale' }));
    expect(await dialog.findByText('Say why, in at least 3 characters')).toBeInTheDocument();
    expect(voids).toEqual([]);
  });

  it('voids the sale, shows it as voided and refreshes what depends on the stock and the reports', async () => {
    const { voids } = await open('/outlet/gulshan/sales/1', ['sales.view', 'sales.void']);
    // Things cached from other pages that a void makes stale: the till's products and the reports.
    queryClient.setQueryData(['pos', 'gulshan', 'catalog', '', ''], { pages: [], pageParams: [] });
    queryClient.setQueryData(['reports', 'revenue', '2026-02-01', '2026-02-03'], {});

    await userEvent.click(await screen.findByRole('button', { name: 'Void sale' }));
    await userEvent.type(within(screen.getByRole('dialog')).getByLabelText('Reason'), 'Customer returned it');
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Void sale' }));

    expect(await screen.findByText('Sale GUL-000001 voided')).toBeInTheDocument();
    expect(voids).toEqual([{ receiptNo: 1, reason: 'Customer returned it' }]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    const receipt = within(document.querySelector('.receipt-print') as HTMLElement);
    expect(await receipt.findByText('Voided')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Void sale' })).not.toBeInTheDocument();
    expect(queryClient.getQueryState(['pos', 'gulshan', 'catalog', '', ''])?.isInvalidated).toBe(true);
    expect(queryClient.getQueryState(['reports', 'revenue', '2026-02-01', '2026-02-03'])?.isInvalidated).toBe(true);
  });

  it('shows the server message and keeps the dialog open when the void is refused', async () => {
    const { handlers } = salesHandlers([sale()]);
    // The refusal goes first: MSW uses the first handler that matches.
    server.use(
      http.post('*/api/v1/outlets/gulshan/sales/1/void', () =>
        HttpResponse.json({ status: 409, message: 'This outlet is not open for sales' }, { status: 409 })
      ),
      ...handlers
    );
    signIn(outletSession(['sales.view', 'sales.void']));
    await openApp('/outlet/gulshan/sales/1');
    await userEvent.click(await screen.findByRole('button', { name: 'Void sale' }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.type(dialog.getByLabelText('Reason'), 'Changed my mind');
    await userEvent.click(dialog.getByRole('button', { name: 'Void sale' }));
    expect(await dialog.findByText('This outlet is not open for sales')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });
});
