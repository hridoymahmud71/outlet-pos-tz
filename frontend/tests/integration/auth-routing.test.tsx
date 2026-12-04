import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { http, HttpResponse } from 'msw';
import { defaultHandlers } from '../helpers/app';
import { setupServer } from 'msw/node';
import { Providers } from '@/app/Providers';
import { createAppRouter } from '@/app/router';
import { toast } from '@/lib/toast';
import { store } from '@/store';
import { logout, setSession } from '@/store/authSlice';
import type { LoginResult } from '@/types/api';

const hqLogin: LoginResult = {
  token: 'hq-token',
  expires_at: '2030-01-01T00:00:00Z',
  user: { username: 'admin', name: 'HQ Admin', email: 'a@x.test', outlet: null, roles: [] },
  permissions: ['reports.view_all'],
};
const cashierLogin: LoginResult = {
  token: 'cashier-token',
  expires_at: '2030-01-01T00:00:00Z',
  user: {
    username: 'gulshan-cashier',
    name: 'Gulshan Cashier',
    email: 'c@x.test',
    outlet: { slug: 'gulshan', name: 'Gulshan', status: 'ACTIVE' },
    roles: [],
  },
  permissions: ['pos.sell'],
};

const server = setupServer(...defaultHandlers);
beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
// Requests still in flight when a test ends can toast afterwards: start each test with an empty toast list.
beforeEach(() => toast.clear());
afterEach(() => {
  server.resetHandlers();
  store.dispatch(logout());
  toast.clear();
});
afterAll(() => server.close());

const loginReplies = (result: LoginResult) =>
  server.use(http.post('*/api/v1/auth/login', () => HttpResponse.json({ status: 200, message: 'ok', data: result })));

const open = async (path: string) => {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  );
  await router.load();
  return router;
};

describe('route guards', () => {
  it('sends a signed-out visitor to the login page and remembers where they were going', async () => {
    const router = await open('/hq/dashboard');
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(router.state.location.search).toMatchObject({ redirect: '/hq/dashboard' });
  });

  it('shows the dashboard to HQ staff who hold the permission', async () => {
    store.dispatch(setSession(hqLogin));
    await open('/hq/dashboard');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
  });

  it('refuses a page whose permission the user lacks', async () => {
    store.dispatch(setSession({ ...hqLogin, permissions: [] }));
    const router = await open('/hq/dashboard');
    expect(await screen.findByText(/do not have access/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  it('keeps an outlet user inside their own outlet', async () => {
    store.dispatch(setSession(cashierLogin));
    const router = await open('/outlet/dhanmondi/pos');
    expect(await screen.findByText(/do not have access/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  it('sends an outlet user away from the HQ console to their outlet', async () => {
    store.dispatch(setSession(cashierLogin));
    const router = await open('/hq/dashboard');
    expect(await screen.findByRole('heading', { name: 'Point of sale' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/outlet/gulshan/pos');
  });

  it('lets HQ staff with outlets.access open any outlet console', async () => {
    store.dispatch(setSession({ ...hqLogin, permissions: ['pos.sell', 'outlets.access'] }));
    await open('/outlet/dhanmondi/pos');
    expect(await screen.findByRole('heading', { name: 'Point of sale' })).toBeInTheDocument();
  });

  it('keeps HQ staff without outlets.access out of every outlet console', async () => {
    store.dispatch(setSession({ ...hqLogin, permissions: ['pos.sell'] }));
    const router = await open('/outlet/dhanmondi/pos');
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  it('lands a stock keeper on inventory, not on a till they cannot use', async () => {
    store.dispatch(setSession({ ...cashierLogin, permissions: ['inventory.view', 'inventory.manage'] }));
    const router = await open('/');
    await waitFor(() => expect(router.state.location.pathname).toBe('/outlet/gulshan/inventory'));
  });

  it('lands a head office user admin on Users, not on a dashboard they cannot see', async () => {
    store.dispatch(setSession({ ...hqLogin, permissions: ['hq.users.manage', 'hq.roles.manage'] }));
    const router = await open('/login');
    await waitFor(() => expect(router.state.location.pathname).toBe('/hq/users'));
  });

  it('tells a user with no access at all, with a way to sign out and no home button that loops', async () => {
    store.dispatch(setSession({ ...cashierLogin, permissions: [] }));
    const router = await open('/');
    expect(await screen.findByText(/do not have access/i)).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/forbidden');
    expect(screen.getByText(/no access to any page yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Back to my home page' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(store.getState().auth.token).toBeNull());
  });

  it('moves a signed-in user away from the login page', async () => {
    store.dispatch(setSession(hqLogin));
    const router = await open('/login');
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/hq/dashboard');
  });
});

describe('login form', () => {
  it('asks for both fields before calling the server', async () => {
    await open('/login');
    await userEvent.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your email or username')).toBeInTheDocument();
    expect(screen.getByText('Enter your password')).toBeInTheDocument();
  });

  it('signs in and lands on the page the user first asked for', async () => {
    loginReplies(hqLogin);
    const router = await open('/hq/dashboard');
    await userEvent.type(await screen.findByLabelText('Email or username'), 'admin');
    await userEvent.type(screen.getByLabelText('Password'), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/hq/dashboard');
    expect(store.getState().auth.token).toBe('hq-token');
  });

  it('sends an outlet user to their outlet after login', async () => {
    loginReplies(cashierLogin);
    const router = await open('/login');
    await userEvent.type(await screen.findByLabelText('Email or username'), 'gulshan-cashier');
    await userEvent.type(screen.getByLabelText('Password'), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/outlet/gulshan/pos'));
  });

  it('shows the server message when the credentials are wrong', async () => {
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json({ status: 401, message: 'Invalid credentials' }, { status: 401 })
      )
    );
    await open('/login');
    await userEvent.type(await screen.findByLabelText('Email or username'), 'admin');
    await userEvent.type(screen.getByLabelText('Password'), 'wrong');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid credentials');
    expect(store.getState().auth.token).toBeNull();
  });

  it('ignores a redirect to another site', async () => {
    loginReplies(hqLogin);
    const router = await open('/login?redirect=//evil.example.com');
    await userEvent.type(await screen.findByLabelText('Email or username'), 'admin');
    await userEvent.type(screen.getByLabelText('Password'), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/hq/dashboard'));
  });
});
