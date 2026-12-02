import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { AuditEntry } from '@/types/api';
import { hqSession, openApp, server, signIn, setupTestServer } from '../helpers/app';

setupTestServer();

const entry = (over: Partial<AuditEntry> = {}): AuditEntry => ({
  event_id: 'e1',
  event_type: 'outlet.created',
  actor: { username: 'admin', name: 'HQ Admin' },
  outlet: { slug: 'gulshan', name: 'Gulshan' },
  entity_type: 'outlet',
  entity_id: 'gulshan',
  payload: { name: 'Gulshan' },
  created_at: '2026-02-03T10:00:00Z',
  ...over,
});

const ok = (data: unknown, meta?: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta });

const replies = (items: AuditEntry[] = [entry()]) => {
  const calls: URLSearchParams[] = [];
  server.use(
    http.get('*/api/v1/outlets', () =>
      ok([{ slug: 'gulshan', name: 'Gulshan' }], { currentPage: 1, totalPages: 1, totalItems: 1 })
    ),
    http.get('*/api/v1/audit-logs', ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return ok(items, { currentPage: 1, totalPages: 1, totalItems: items.length });
    })
  );
  return calls;
};

const openAudit = async (path = '/hq/audit') => {
  signIn(hqSession(['audit.view_all', 'outlets.manage']));
  return openApp(path);
};

describe('HQ audit log', () => {
  it('lists events with a readable label, the actor and the outlet', async () => {
    replies([entry(), entry({ event_id: 'e2', event_type: 'user.created', actor: null, outlet: null, payload: null })]);
    await openAudit();
    const table = within(await screen.findByRole('table'));
    expect(table.getByText('Outlet created')).toBeInTheDocument();
    expect(table.getByText('HQ Admin')).toBeInTheDocument();
    expect(table.getByText('User created')).toBeInTheDocument();
    expect(table.getByText('System')).toBeInTheDocument();
    expect(table.getByText('Head office')).toBeInTheDocument();
    expect(document.title).toBe('Audit log · OutletPOS');
  });

  it('keeps the raw details one click away', async () => {
    replies();
    await openAudit();
    await screen.findByRole('table');
    await userEvent.click(screen.getByText('Details'));
    expect(screen.getByText(/"name": "Gulshan"/)).toBeInTheDocument();
  });

  it('shows an empty state', async () => {
    replies([]);
    await openAudit();
    expect(await screen.findByText('No events found')).toBeInTheDocument();
  });

  it('sends the filters to the server and keeps them in the address bar', async () => {
    const calls = replies();
    const router = await openAudit();
    await screen.findByRole('table');
    await userEvent.selectOptions(screen.getByLabelText('Event'), 'sale.voided');
    await waitFor(() => expect(calls.at(-1)?.get('event_type')).toBe('sale.voided'));
    await userEvent.selectOptions(await screen.findByRole('option', { name: 'Gulshan' }).then(() => screen.getByLabelText('Outlet')), 'gulshan');
    await waitFor(() => expect(calls.at(-1)?.get('outlet')).toBe('gulshan'));
    expect(router.state.location.search).toMatchObject({ event_type: 'sale.voided', outlet: 'gulshan' });
  });

  it('can show only head-office events, and never combines that with an outlet', async () => {
    const calls = replies();
    const router = await openAudit('/hq/audit?outlet=gulshan');
    await screen.findByRole('table');
    expect(calls[0].get('outlet')).toBe('gulshan');
    await userEvent.selectOptions(screen.getByLabelText('Outlet'), 'Head office (HQ)');
    await waitFor(() => expect(calls.at(-1)?.get('hq')).toBe('yes'));
    expect(calls.at(-1)?.get('outlet')).toBeNull();
    expect(router.state.location.search).toMatchObject({ hq: 'yes' });
    expect(screen.getByLabelText('Outlet')).toHaveValue('__hq__');
    await userEvent.selectOptions(screen.getByLabelText('Outlet'), 'Gulshan');
    // That list is cached already, so check the address bar and the box instead of a new request.
    await waitFor(() => expect(router.state.location.search).toMatchObject({ outlet: 'gulshan' }));
    expect(router.state.location.search).not.toHaveProperty('hq');
    expect(screen.getByLabelText('Outlet')).toHaveValue('gulshan');
  });

  it('sends the browser time zone, so the day picked is the day the page shows', async () => {
    const calls = replies();
    await openAudit('/hq/audit?from=2026-03-10&to=2026-03-10');
    await screen.findByRole('table');
    expect(calls[0].get('tz')).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
  });

  it('reads the date range from the address bar and warns when it runs backwards', async () => {
    const calls = replies();
    await openAudit('/hq/audit?from=2026-03-10&to=2026-03-01');
    await screen.findByRole('table');
    expect(calls[0].get('from')).toBe('2026-03-10');
    expect(screen.getByRole('alert')).toHaveTextContent('start day is after the end day');
  });

  it('ignores an invalid event type in the address bar', async () => {
    const calls = replies();
    await openAudit('/hq/audit?event_type=bogus&from=nope');
    await screen.findByRole('table');
    expect(calls[0].get('event_type')).toBeNull();
    expect(calls[0].get('from')).toBeNull();
  });

  it('keeps people without the audit permission out', async () => {
    signIn(hqSession(['catalog.manage']));
    const router = await openApp('/hq/audit');
    expect(router.state.location.pathname).toBe('/forbidden');
  });
});
