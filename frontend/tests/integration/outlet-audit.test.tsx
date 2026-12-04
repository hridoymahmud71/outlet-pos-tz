import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { AuditEntry } from '@/types/api';
import { hqSession, openApp, outletSession, server, setupTestServer, signIn } from '../helpers/app';

setupTestServer();

const entry = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  event_id: 'e1',
  event_type: 'sale.completed',
  actor: { username: 'gulshan-cashier', name: 'Gulshan Cashier' },
  outlet: { slug: 'gulshan', name: 'Gulshan' },
  entity_type: 'sale',
  entity_id: 'GUL-000001',
  payload: { total_amount: '1300.00' },
  created_at: '2026-02-03T10:00:00Z',
  ...over,
});

const many = (count: number): AuditEntry[] =>
  Array.from({ length: count }, (_, i) =>
    entry({ event_id: `e${i + 1}`, entity_id: `GUL-${String(i + 1).padStart(6, '0')}` })
  );

const ok = (data: unknown, meta?: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });

/** Answers one outlet's audit trail like the server (event filter, paging) and records every request. */
const replies = (entries: AuditEntry[] = [entry()]) => {
  const calls: URLSearchParams[] = [];
  const outletListCalls: string[] = [];
  server.use(
    http.get('*/api/v1/outlets/gulshan/audit-logs', ({ request }) => {
      const params = new URL(request.url).searchParams;
      calls.push(params);
      const type = params.get('event_type');
      const limit = Number(params.get('limit') ?? 20);
      const page = Number(params.get('page') ?? 1);
      const matching = entries.filter((e) => !type || e.event_type === type);
      return ok(matching.slice((page - 1) * limit, page * limit), {
        currentPage: page,
        totalPages: Math.max(1, Math.ceil(matching.length / limit)),
        totalItems: matching.length,
      });
    }),
    // The outlet list is for head office: an outlet's own page must never ask for it.
    http.get('*/api/v1/outlets', ({ request }) => {
      outletListCalls.push(request.url);
      return ok([], { currentPage: 1, totalPages: 1, totalItems: 0 });
    })
  );
  return { calls, outletListCalls };
};

const open = async (path = '/outlet/gulshan/audit', permissions = ['outlet.audit.view']) => {
  signIn(outletSession(permissions));
  return openApp(path);
};

describe('outlet audit log', () => {
  it('lists what happened at the outlet with a readable label, who did it and the details', async () => {
    replies([entry(), entry({ event_id: 'e2', event_type: 'sale.voided', entity_id: 'GUL-000002', payload: {} })]);
    await open();
    const table = within(await screen.findByRole('table'));
    expect(table.getByText('Sale completed')).toBeInTheDocument();
    expect(table.getByText('Sale voided')).toBeInTheDocument();
    expect(table.getAllByText('Gulshan Cashier')).toHaveLength(2);
    expect(table.getByText('sale · GUL-000001')).toBeInTheDocument();
    await userEvent.click(table.getByText('Details'));
    expect(screen.getByText(/"total_amount": "1300.00"/)).toBeInTheDocument();
    expect(document.title).toBe('Audit log · OutletPOS');
  });

  it('leaves out the outlet column and the outlet filter, as the page is about one outlet', async () => {
    replies();
    await open();
    const table = within(await screen.findByRole('table'));
    expect(table.queryByRole('columnheader', { name: 'Outlet' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Outlet')).not.toBeInTheDocument();
  });

  it('never asks for the list of outlets, which an outlet manager may not read', async () => {
    const { outletListCalls } = replies();
    await open();
    await screen.findByRole('table');
    expect(outletListCalls).toEqual([]);
  });

  it('offers only the events an outlet can have: sales and stock, but no catalog events', async () => {
    replies();
    await open();
    await screen.findByRole('table');
    const events = within(screen.getByLabelText('Event'));
    expect(events.getByRole('option', { name: 'Sale completed' })).toBeInTheDocument();
    expect(events.getByRole('option', { name: 'Stock adjusted' })).toBeInTheDocument();
    expect(events.queryByRole('option', { name: 'Product created' })).not.toBeInTheDocument();
    expect(events.queryByRole('option', { name: 'Product status changed' })).not.toBeInTheDocument();
  });

  it('asks the server for the event filter, from the first page, and keeps it in the address bar', async () => {
    const { calls } = replies([entry(), entry({ event_id: 'e2', event_type: 'sale.voided' })]);
    const router = await open();
    await screen.findByRole('table');
    await userEvent.selectOptions(screen.getByLabelText('Event'), 'sale.voided');
    await waitFor(() => expect(calls.at(-1)?.get('event_type')).toBe('sale.voided'));
    expect(router.state.location.search).toMatchObject({ event_type: 'sale.voided' });
    expect(await screen.findAllByRole('row')).toHaveLength(2); // header and the one voided sale
  });

  it('sends the days in the browser time zone and warns when the range runs backwards', async () => {
    const { calls } = replies();
    await open('/outlet/gulshan/audit?from=2026-03-10&to=2026-03-01');
    await screen.findByRole('table');
    expect(calls[0]?.get('from')).toBe('2026-03-10');
    expect(calls[0]?.get('tz')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(screen.getByRole('alert')).toHaveTextContent('start day is after the end day');
  });

  it('ignores an outlet or head-office filter put in the address bar', async () => {
    const { calls } = replies();
    await open('/outlet/gulshan/audit?outlet=dhanmondi&hq=yes');
    await screen.findByRole('table');
    expect(calls[0]?.get('outlet')).toBeNull();
    expect(calls[0]?.get('hq')).toBeNull();
  });

  it('pages on the server', async () => {
    const { calls } = replies(many(60));
    await open();
    await screen.findByText('60 items · page 1 of 3');
    await userEvent.click(screen.getByRole('button', { name: /Next/ }));
    await screen.findByText('60 items · page 2 of 3');
    expect(calls.map((params) => params.get('page') ?? '1')).toEqual(['1', '2']);
  });

  it('shows an empty state, and the server message when it cannot be loaded', async () => {
    replies([]);
    await open();
    expect(await screen.findByText('No events found')).toBeInTheDocument();
  });

  it('shows the server message when the trail cannot be loaded', async () => {
    server.use(
      http.get('*/api/v1/outlets/gulshan/audit-logs', () =>
        HttpResponse.json({ status: 409, message: 'The log is being archived' }, { status: 409 })
      )
    );
    await open();
    expect(await screen.findByText('The log is being archived')).toBeInTheDocument();
  });
});

describe('outlet audit log: who can open it', () => {
  it('is the last item in the menu', async () => {
    replies();
    await open('/outlet/gulshan/audit', ['pos.sell', 'outlet.users.manage', 'outlet.audit.view']);
    await screen.findByRole('table');
    const nav = within(screen.getByRole('complementary', { name: 'Main menu' }));
    expect(nav.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Point of sale',
      'Staff',
      'Audit log',
    ]);
  });

  it('needs outlet.audit.view', async () => {
    signIn(outletSession(['pos.sell']));
    expect((await openApp('/outlet/gulshan/audit')).state.location.pathname).toBe('/forbidden');
  });

  it('lets an HQ user in who may enter outlets and read their audit log', async () => {
    replies();
    signIn(hqSession(['outlet.audit.view', 'outlets.access']));
    const router = await openApp('/outlet/gulshan/audit');
    expect(await screen.findByRole('table')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/outlet/gulshan/audit');
  });

  it('keeps an outlet user out of another outlet', async () => {
    signIn(outletSession(['outlet.audit.view']));
    expect((await openApp('/outlet/dhanmondi/audit')).state.location.pathname).toBe('/forbidden');
  });
});
