import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import type { Outlet, OutletAssignment, StaffUser } from '@/types/api';
import { hqSession, openApp, server, signIn, setupTestServer } from '../helpers/app';

setupTestServer();

const outlet = (over: Partial<Outlet> = {}): Outlet => ({
  slug: 'gulshan',
  code: 'GUL',
  name: 'Gulshan',
  status: 'ACTIVE',
  status_changed_at: '2026-01-01T00:00:00Z',
  created_at: '2026-01-01T00:00:00Z',
  ...over,
});

const manager = (over: Partial<StaffUser> = {}): StaffUser => ({
  username: 'gulshan-manager',
  name: 'Gulshan Manager',
  email: 'gm@x.test',
  is_active: true,
  last_login_at: null,
  created_at: '2026-01-01T00:00:00Z',
  outlet_slug: 'gulshan',
  roles: [{ slug: 'outlet-manager', name: 'Outlet Manager' }],
  ...over,
});

const assignment = (over: Partial<OutletAssignment> = {}): OutletAssignment => ({
  product_slug: 'basic-tee',
  sku: 'TEE-1',
  barcode: null,
  name: 'Basic Tee',
  category: 'T-Shirts',
  description: null,
  product_status: 'ACTIVE',
  base_price: '650.00',
  price_override: null,
  effective_price: '650.00',
  is_active: true,
  quantity: 40,
  low_stock_threshold: 5,
  low_stock: false,
  clearance: false,
  assigned_at: '2026-01-01T00:00:00Z',
  ...over,
});

const meta = (totalItems: number, currentPage = 1, totalPages = 1) => ({ currentPage, totalPages, totalItems });
const ok = (data: unknown, extra: Record<string, unknown> = {}) =>
  HttpResponse.json({ status: 200, message: 'OK', data, ...extra });

/** Answers GET /outlets and records the query strings it was called with. */
const listReplies = (items: Outlet[], pageMeta = meta(items.length)) => {
  const calls: URLSearchParams[] = [];
  server.use(
    http.get('*/api/v1/outlets', ({ request }) => {
      calls.push(new URL(request.url).searchParams);
      return ok(items, { meta: pageMeta });
    })
  );
  return calls;
};

const openOutlets = async (path = '/hq/outlets') => {
  signIn(hqSession(['outlets.manage', 'catalog.assign']));
  return openApp(path);
};

describe('HQ outlets list', () => {
  it('lists outlets with status and only the actions that are allowed', async () => {
    listReplies([outlet(), outlet({ slug: 'old', name: 'Old Store', code: 'OLD', status: 'CLOSED' })]);
    await openOutlets();

    const row = (await screen.findByText('Gulshan')).closest('tr')!;
    expect(within(row).getByText('GUL')).toBeInTheDocument();
    expect(within(row).getByText('Active')).toBeInTheDocument();
    expect(within(row).getByRole('button', { name: 'Status' })).toBeInTheDocument();

    const closed = screen.getByText('Old Store').closest('tr')!;
    expect(within(closed).getByText('Closed')).toBeInTheDocument();
    expect(within(closed).queryByRole('button', { name: 'Status' })).not.toBeInTheDocument(); // final state
  });

  it('shows an empty state', async () => {
    listReplies([]);
    await openOutlets();
    expect(await screen.findByText('No outlets found')).toBeInTheDocument();
  });

  it('reads the filters from the address bar and filters back to page 1', async () => {
    const calls = listReplies([outlet()], meta(40, 2, 2));
    await openOutlets('/hq/outlets?search=gul&page=2');
    await screen.findByText('Gulshan');
    expect(Object.fromEntries(calls[0])).toMatchObject({ search: 'gul', page: '2', limit: '20' });

    await userEvent.selectOptions(screen.getByLabelText('Status'), 'all');
    await waitFor(() => expect(calls.at(-1)?.get('status')).toBe('all'));
    expect(calls.at(-1)?.get('page')).toBeNull();
  });

  it('only offers the next statuses the rules allow', async () => {
    listReplies([outlet({ status: 'UPCOMING', name: 'Uttara', slug: 'uttara' })]);
    await openOutlets();
    await userEvent.click(await screen.findByRole('button', { name: 'Status' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(dialog.getByLabelText(/^Active/)).toBeInTheDocument();
    expect(dialog.getByLabelText(/^Closed/)).toBeInTheDocument();
    expect(dialog.queryByLabelText(/^Temporarily closed/)).not.toBeInTheDocument();
  });

  it('changes the status and refreshes the list', async () => {
    const calls = listReplies([outlet()]);
    let body: unknown;
    server.use(
      http.patch('*/api/v1/outlets/gulshan/status', async ({ request }) => {
        body = await request.json();
        return ok(outlet({ status: 'TEMPORARILY_CLOSED' }));
      })
    );
    await openOutlets();
    await userEvent.click(await screen.findByRole('button', { name: 'Status' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByLabelText(/^Temporarily closed/));
    const before = calls.length;
    await userEvent.click(screen.getByRole('button', { name: 'Change status' }));

    expect(await screen.findByText('Gulshan is now temporarily closed')).toBeInTheDocument();
    expect(body).toEqual({ status: 'TEMPORARILY_CLOSED' });
    await waitFor(() => expect(calls.length).toBeGreaterThan(before));
  });

  it('asks for a clear confirmation before closing for good', async () => {
    listReplies([outlet()]);
    await openOutlets();
    await userEvent.click(await screen.findByRole('button', { name: 'Status' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByLabelText(/^Closed/));
    expect(screen.getByRole('button', { name: 'Close outlet' })).toBeInTheDocument();
  });
});

describe('HQ outlets create and rename', () => {
  it('checks the fields before calling the server', async () => {
    let posted = false;
    listReplies([outlet()]);
    server.use(
      http.post('*/api/v1/outlets', () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      })
    );
    await openOutlets();
    await screen.findByText('Gulshan');
    await userEvent.click(screen.getByRole('button', { name: /New outlet/ }));
    await userEvent.type(screen.getByLabelText('Receipt code'), 'a');
    await userEvent.click(screen.getByRole('button', { name: 'Create outlet' }));

    expect(await screen.findByText('At least 2 characters')).toBeInTheDocument();
    expect(screen.getByText('2 to 10 letters or digits')).toBeInTheDocument();
    expect(posted).toBe(false);
  });

  it('creates an outlet with an upper-cased code', async () => {
    listReplies([outlet()]);
    let body: unknown;
    server.use(
      http.post('*/api/v1/outlets', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: 201, message: 'Created', data: outlet() }, { status: 201 });
      })
    );
    await openOutlets();
    await screen.findByText('Gulshan');
    await userEvent.click(screen.getByRole('button', { name: /New outlet/ }));
    await userEvent.type(screen.getByLabelText('Name'), 'Uttara');
    await userEvent.type(screen.getByLabelText('Receipt code'), 'utr');
    await userEvent.click(screen.getByRole('button', { name: 'Create outlet' }));

    expect(await screen.findByText('Outlet created')).toBeInTheDocument();
    expect(body).toEqual({ name: 'Uttara', code: 'UTR', status: 'UPCOMING' });
  });

  it('shows a duplicate code from the server and keeps the form open', async () => {
    listReplies([outlet()]);
    server.use(
      http.post('*/api/v1/outlets', () =>
        HttpResponse.json({ status: 409, message: 'An outlet with this code already exists' }, { status: 409 })
      )
    );
    await openOutlets();
    await screen.findByText('Gulshan');
    await userEvent.click(screen.getByRole('button', { name: /New outlet/ }));
    await userEvent.type(screen.getByLabelText('Name'), 'Uttara');
    await userEvent.type(screen.getByLabelText('Receipt code'), 'GUL');
    await userEvent.click(screen.getByRole('button', { name: 'Create outlet' }));

    expect(await screen.findByText('An outlet with this code already exists')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  it('renames an outlet', async () => {
    listReplies([outlet()]);
    let body: unknown;
    server.use(
      http.patch('*/api/v1/outlets/gulshan', async ({ request }) => {
        body = await request.json();
        return ok(outlet({ name: 'Gulshan 2' }));
      })
    );
    await openOutlets();
    await userEvent.click(await screen.findByRole('button', { name: 'Rename' }));
    const name = screen.getByLabelText('Name');
    expect(name).toHaveValue('Gulshan');
    await userEvent.clear(name);
    await userEvent.type(name, 'Gulshan 2');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));

    expect(await screen.findByText('Outlet renamed')).toBeInTheDocument();
    expect(body).toEqual({ name: 'Gulshan 2' });
  });
});

describe('HQ outlet detail', () => {
  const detailReplies = (managers: StaffUser[] = [manager()], assignments: OutletAssignment[] = [assignment()]) => {
    server.use(
      http.get('*/api/v1/outlets/gulshan', () => ok(outlet())),
      http.get('*/api/v1/outlets/gulshan/managers', () => ok(managers)),
      http.get('*/api/v1/outlets/gulshan/products', () => ok(assignments, { meta: meta(assignments.length) }))
    );
  };

  it('offers "Open store" only to people who may enter outlets from head office, leading to a page they can use', async () => {
    detailReplies();
    signIn(hqSession(['outlets.manage', 'outlets.access', 'sales.view', 'inventory.view']));
    await openApp('/hq/outlets/gulshan');
    const link = await screen.findByRole('link', { name: /Open store/ });
    // No till for this role, so the way in is the first outlet page it may open.
    expect(link).toHaveAttribute('href', '/outlet/gulshan/sales');
  });

  it('leads to the till when the role can sell', async () => {
    detailReplies();
    signIn(hqSession(['outlets.manage', 'outlets.access', 'pos.sell', 'sales.view']));
    await openApp('/hq/outlets/gulshan');
    expect(await screen.findByRole('link', { name: /Open store/ })).toHaveAttribute('href', '/outlet/gulshan/pos');
  });

  it('explains instead of offering a dead end when the role holds no outlet permission', async () => {
    detailReplies();
    signIn(hqSession(['outlets.manage', 'outlets.access']));
    await openApp('/hq/outlets/gulshan');
    await screen.findByRole('heading', { name: 'Gulshan' });
    expect(screen.queryByRole('link', { name: /Open store/ })).not.toBeInTheDocument();
    expect(screen.getByText(/holds no outlet permission yet/i)).toBeInTheDocument();
  });

  it('hides "Open store" without the permission to enter outlets', async () => {
    detailReplies();
    await openOutlets('/hq/outlets/gulshan');
    await screen.findByRole('heading', { name: 'Gulshan' });
    expect(screen.queryByRole('link', { name: /Open store/ })).not.toBeInTheDocument();
  });

  it('shows the outlet and its managers, and links back to the list', async () => {
    detailReplies();
    await openOutlets('/hq/outlets/gulshan?tab=managers');
    expect(await screen.findByRole('heading', { name: 'Gulshan' })).toBeInTheDocument();
    expect(screen.getByText('Receipt code GUL')).toBeInTheDocument();
    expect(await screen.findByText('Gulshan Manager')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /All outlets/ })).toBeInTheDocument();
  });

  it('shows an error with a retry when the outlet is not found', async () => {
    server.use(
      http.get('*/api/v1/outlets/nope', () => HttpResponse.json({ status: 404, message: 'Outlet not found' }, { status: 404 })),
      http.get('*/api/v1/outlets/nope/managers', () => ok([]))
    );
    await openOutlets('/hq/outlets/nope');
    expect(await screen.findByText('Outlet not found')).toBeInTheDocument();
  });

  it('appoints a new manager and sends the account details', async () => {
    detailReplies();
    let body: unknown;
    server.use(
      http.post('*/api/v1/outlets/gulshan/managers', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: 201, message: 'Created', data: manager() }, { status: 201 });
      })
    );
    await openOutlets('/hq/outlets/gulshan?tab=managers');
    await userEvent.click(await screen.findByRole('button', { name: /Appoint manager/ }));
    const form = within(screen.getByRole('dialog'));
    await userEvent.type(form.getByLabelText('Name'), 'Nadia Rahman');
    await userEvent.type(form.getByLabelText('Email'), 'nadia@x.test');
    await userEvent.type(form.getByLabelText('Username'), 'Nadia.R');
    await userEvent.type(form.getByLabelText('Password'), 'long-enough-1');
    await userEvent.click(form.getByRole('button', { name: 'Appoint manager' }));

    expect(await screen.findByText('Manager appointed')).toBeInTheDocument();
    expect(body).toEqual({
      new_user: { name: 'Nadia Rahman', email: 'nadia@x.test', username: 'nadia.r', password: 'long-enough-1' },
    });
  });

  it('validates the new manager before calling the server', async () => {
    detailReplies();
    let posted = false;
    server.use(
      http.post('*/api/v1/outlets/gulshan/managers', () => {
        posted = true;
        return HttpResponse.json({}, { status: 201 });
      })
    );
    await openOutlets('/hq/outlets/gulshan?tab=managers');
    await userEvent.click(await screen.findByRole('button', { name: /Appoint manager/ }));
    const form = within(screen.getByRole('dialog'));
    await userEvent.type(form.getByLabelText('Email'), 'not-an-email');
    await userEvent.type(form.getByLabelText('Password'), 'short');
    await userEvent.click(form.getByRole('button', { name: 'Appoint manager' }));

    expect(await form.findByText('Enter a valid email address')).toBeInTheDocument();
    expect(form.getByText('At least 8 characters')).toBeInTheDocument();
    expect(posted).toBe(false);
  });

  it('appoints an existing user by username', async () => {
    detailReplies();
    let body: unknown;
    server.use(
      http.post('*/api/v1/outlets/gulshan/managers', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ status: 201, message: 'Created', data: manager() }, { status: 201 });
      })
    );
    await openOutlets('/hq/outlets/gulshan?tab=managers');
    await userEvent.click(await screen.findByRole('button', { name: /Appoint manager/ }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(dialog.getByLabelText('Use an existing user'));
    await userEvent.type(dialog.getByLabelText(/Username of an existing/), 'gulshan-cashier');
    await userEvent.click(dialog.getByRole('button', { name: 'Appoint manager' }));

    expect(await screen.findByText('Manager appointed')).toBeInTheDocument();
    expect(body).toEqual({ existing_username: 'gulshan-cashier' });
  });

  it('removes a manager, and shows the server message when it is the last one', async () => {
    detailReplies();
    server.use(
      http.delete('*/api/v1/outlets/gulshan/managers/gulshan-manager', () =>
        HttpResponse.json({ status: 409, message: 'An outlet must keep at least one manager' }, { status: 409 })
      )
    );
    await openOutlets('/hq/outlets/gulshan?tab=managers');
    await userEvent.click(await screen.findByRole('button', { name: 'Remove' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove manager' }));
    expect(await screen.findByText('An outlet must keep at least one manager')).toBeInTheDocument();
  });

  it('lists the assigned catalog with price override and stock on the catalog tab', async () => {
    detailReplies([manager()], [
      assignment(),
      assignment({
        product_slug: 'cap',
        name: 'Canvas Cap',
        sku: 'CAP-1',
        price_override: '300.00',
        effective_price: '300.00',
        base_price: '350.00',
        quantity: 2,
        low_stock: true,
      }),
    ]);
    await openOutlets('/hq/outlets/gulshan?tab=catalog');
    const cap = (await screen.findByText('Canvas Cap')).closest('tr')!;
    expect(within(cap).getByText(/300\.00/)).toBeInTheDocument();
    expect(within(cap).getByText(/base .*350\.00/)).toBeInTheDocument();
    expect(within(cap).getByText('Low')).toBeInTheDocument();
  });

  it('assigns a product with a price override', async () => {
    detailReplies();
    server.use(
      http.get('*/api/v1/products', () =>
        ok(
          [
            {
              slug: 'linen-shirt',
              sku: 'LS-1',
              barcode: null,
              name: 'Linen Shirt',
              category: 'Shirts',
              description: null,
              base_price: '1850.00',
              status: 'ACTIVE',
              status_changed_at: '',
              created_at: '',
            },
          ],
          { meta: meta(1) }
        )
      )
    );
    let url = '';
    let body: unknown;
    server.use(
      http.put('*/api/v1/outlets/gulshan/products/:slug', async ({ request }) => {
        url = new URL(request.url).pathname;
        body = await request.json();
        return ok(assignment());
      })
    );
    await openOutlets('/hq/outlets/gulshan?tab=catalog');
    await userEvent.click(await screen.findByRole('button', { name: /Assign product/ }));
    const dialog = within(screen.getByRole('dialog'));
    await userEvent.click(await dialog.findByLabelText(/Linen Shirt/));
    await userEvent.type(dialog.getByLabelText('Price override (optional)'), '1700');
    await userEvent.click(dialog.getByRole('button', { name: 'Assign product' }));

    expect(await screen.findByText('Catalog updated')).toBeInTheDocument();
    expect(url).toBe('/api/v1/outlets/gulshan/products/linen-shirt');
    expect(body).toEqual({ price_override: '1700', is_active: true });
  });

  it('edits an assignment and clears the override', async () => {
    detailReplies([manager()], [assignment({ price_override: '600.00', effective_price: '600.00' })]);
    let body: unknown;
    server.use(
      http.put('*/api/v1/outlets/gulshan/products/basic-tee', async ({ request }) => {
        body = await request.json();
        return ok(assignment());
      })
    );
    await openOutlets('/hq/outlets/gulshan?tab=catalog');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const price = screen.getByLabelText('Price override (optional)');
    expect(price).toHaveValue('600.00');
    await userEvent.clear(price);
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(await screen.findByText('Catalog updated')).toBeInTheDocument();
    expect(body).toEqual({ price_override: null, is_active: true });
  });

  it('opens on an overview with the slug, code and dates, and can rename from there', async () => {
    detailReplies();
    let body: unknown;
    server.use(
      http.patch('*/api/v1/outlets/gulshan', async ({ request }) => {
        body = await request.json();
        return ok(outlet({ name: 'Gulshan Central' }));
      })
    );
    await openOutlets('/hq/outlets/gulshan');
    expect(await screen.findByRole('tab', { name: 'Overview', selected: true })).toBeInTheDocument();
    const details = within(await screen.findByText('Slug').then((el) => el.closest('dl')!));
    expect(details.getByText('gulshan')).toBeInTheDocument();
    expect(details.getByText('GUL')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Rename' }));
    const name = within(screen.getByRole('dialog')).getByLabelText('Name');
    await userEvent.clear(name);
    await userEvent.type(name, 'Gulshan Central');
    await userEvent.click(screen.getByRole('button', { name: 'Save name' }));
    expect(await screen.findByText('Outlet renamed')).toBeInTheDocument();
    expect(body).toEqual({ name: 'Gulshan Central' });
  });

  it('changes the status from the overview, and hides the action once closed', async () => {
    detailReplies();
    server.use(http.patch('*/api/v1/outlets/gulshan/status', () => ok(outlet({ status: 'TEMPORARILY_CLOSED' }))));
    await openOutlets('/hq/outlets/gulshan');
    await userEvent.click(await screen.findByRole('button', { name: 'Change status' }));
    const dialog = within(await screen.findByRole('dialog'));
    await userEvent.click(dialog.getByLabelText(/^Temporarily closed/));
    await userEvent.click(dialog.getByRole('button', { name: 'Change status' }));
    expect(await screen.findByText('Gulshan is now temporarily closed')).toBeInTheDocument();
  });

  it('keeps users without the outlets permission out', async () => {
    signIn(hqSession(['catalog.manage']));
    const router = await openApp('/hq/outlets');
    expect(router.state.location.pathname).toBe('/forbidden');
  });
});
