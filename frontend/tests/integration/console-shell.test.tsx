import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { store } from '@/store';
import { hqSession, openApp, server, setupTestServer, signIn } from '../helpers/app';

setupTestServer();

describe('console shell', () => {
  it('shows the signed-in person and their outlet in the account menu', async () => {
    signIn({
      ...hqSession(['pos.sell']),
      user: {
        username: 'gulshan-cashier',
        name: 'Gulshan Cashier',
        email: 'cashier@x.test',
        outlet: { slug: 'gulshan', name: 'Gulshan', status: 'ACTIVE' },
        roles: [],
      },
    });
    await openApp('/outlet/gulshan/pos');
    const trigger = await screen.findByRole('button', { name: 'Account menu' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu');
    expect(within(menu).getByText('cashier@x.test')).toBeInTheDocument();
    expect(within(menu).getByText('Gulshan')).toBeInTheDocument();
  });

  it('closes the account menu with Escape', async () => {
    signIn(hqSession(['reports.view_all']));
    await openApp('/hq/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('switches to dark mode from the account menu and remembers it', async () => {
    signIn(hqSession(['reports.view_all']));
    await openApp('/hq/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Dark' }));
    expect(store.getState().ui.theme).toBe('dark');
    await waitFor(() => expect(document.documentElement).toHaveClass('dark'));
    await userEvent.click(screen.getByRole('button', { name: 'Account menu' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Light' }));
    await waitFor(() => expect(document.documentElement).not.toHaveClass('dark'));
  });

  it('signs out: tells the server, clears the session and shows the login page', async () => {
    let loggedOut = false;
    server.use(
      http.post('*/api/v1/auth/logout', () => {
        loggedOut = true;
        return HttpResponse.json({ status: 200, message: 'Logged out' });
      })
    );
    signIn(hqSession(['reports.view_all']));
    const router = await openApp('/hq/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(loggedOut).toBe(true);
    expect(store.getState().auth.token).toBeNull();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('still signs out locally when the server cannot be reached', async () => {
    server.use(http.post('*/api/v1/auth/logout', () => HttpResponse.error()));
    signIn(hqSession(['reports.view_all']));
    await openApp('/hq/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Account menu' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(await screen.findByRole('heading', { name: 'Welcome back' })).toBeInTheDocument();
    expect(store.getState().auth.token).toBeNull();
  });

  it('opens the phone menu as a drawer, follows a link and closes it', async () => {
    signIn(hqSession(['reports.view_all', 'catalog.manage']));
    server.use(
      http.get('*/api/v1/products', () =>
        HttpResponse.json({ status: 200, message: 'OK', data: [], meta: { currentPage: 1, totalPages: 1, totalItems: 0 } })
      )
    );
    const router = await openApp('/hq/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Open menu' }));
    const drawer = await screen.findByRole('dialog', { name: 'Main menu' });
    await userEvent.click(within(drawer).getByRole('link', { name: 'Products' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/hq/products'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Main menu' })).not.toBeInTheDocument());
  });

  it('closes the drawer with Escape', async () => {
    signIn(hqSession(['reports.view_all']));
    await openApp('/hq/dashboard');
    await userEvent.click(await screen.findByRole('button', { name: 'Open menu' }));
    await screen.findByRole('dialog', { name: 'Main menu' });
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Main menu' })).not.toBeInTheDocument());
  });

  it('lists only the pages the user may open, with the current one marked', async () => {
    signIn(hqSession(['reports.view_all']));
    await openApp('/hq/dashboard');
    const nav = within(await screen.findByRole('complementary', { name: 'Main menu' }));
    expect(nav.getByRole('link', { name: 'Dashboard' })).toHaveAttribute('aria-current', 'page');
    expect(nav.queryByRole('link', { name: 'Products' })).not.toBeInTheDocument();
  });
});

describe('password field on the login page', () => {
  it('hides the password until asked, and toggles back', async () => {
    await openApp('/login');
    const password = await screen.findByLabelText('Password');
    expect(password).toHaveAttribute('type', 'password');
    await userEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Hide password' }));
    expect(password).toHaveAttribute('type', 'password');
  });
});
