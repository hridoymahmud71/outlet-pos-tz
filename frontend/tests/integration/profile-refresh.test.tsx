import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { store } from '@/store';
import { hqSession, openApp, outletSession, server, setupTestServer, signIn } from '../helpers/app';

setupTestServer();

const ok = (data: unknown) => HttpResponse.json({ status: 200, message: 'OK', data });

describe('permissions are refreshed from the server', () => {
  it('lets a user in after an admin gave them a permission, without signing in again', async () => {
    // Signed in earlier with only pos.sell; since then an admin added outlets.access.
    signIn(hqSession(['pos.sell']));
    const me = hqSession(['pos.sell', 'outlets.access']);
    server.use(
      http.get('*/api/v1/auth/me', () => ok({ user: me.user, permissions: me.permissions })),
      http.get('*/api/v1/outlets/gulshan/catalog', () => ok([]))
    );
    const router = await openApp('/outlet/gulshan/pos');
    expect(router.state.location.pathname).toBe('/outlet/gulshan/pos');
    expect(store.getState().auth.permissions).toContain('outlets.access');
  });

  it('takes a permission away that an admin removed', async () => {
    signIn(hqSession(['reports.view_all', 'catalog.manage']));
    const me = hqSession(['reports.view_all']);
    server.use(http.get('*/api/v1/auth/me', () => ok({ user: me.user, permissions: me.permissions })));
    const router = await openApp('/hq/products');
    expect(router.state.location.pathname).toBe('/forbidden');
  });

  it('refreshes the outlet status shown on the till', async () => {
    signIn(outletSession(['pos.sell'], { slug: 'gulshan', name: 'Gulshan', status: 'ACTIVE' }));
    const closed = outletSession(['pos.sell'], { slug: 'gulshan', name: 'Gulshan', status: 'TEMPORARILY_CLOSED' });
    server.use(
      http.get('*/api/v1/auth/me', () => ok({ user: closed.user, permissions: closed.permissions })),
      http.get('*/api/v1/outlets/gulshan/catalog', () => ok([]))
    );
    await openApp('/outlet/gulshan/pos');
    expect(await screen.findByText(/temporarily closed, so sales are switched off/)).toBeInTheDocument();
  });

  it('asks only once per page load, not on every page change', async () => {
    let asked = 0;
    signIn(hqSession(['reports.view_all', 'catalog.manage']));
    const me = hqSession(['reports.view_all', 'catalog.manage']);
    server.use(
      http.get('*/api/v1/auth/me', () => {
        asked += 1;
        return ok({ user: me.user, permissions: me.permissions });
      }),
      http.get('*/api/v1/products', () =>
        HttpResponse.json({ status: 200, message: 'OK', data: [], meta: { currentPage: 1, totalPages: 1, totalItems: 0 } })
      ),
      http.get('*/api/v1/products/categories', () => ok([]))
    );
    const router = await openApp('/hq/dashboard');
    await router.navigate({ to: '/hq/products' });
    await router.navigate({ to: '/hq/dashboard' });
    expect(asked).toBe(1);
  });

  it('keeps working with the saved permissions when the server cannot be reached', async () => {
    signIn(hqSession(['reports.view_all']));
    server.use(http.get('*/api/v1/auth/me', () => HttpResponse.error()));
    const router = await openApp('/hq/dashboard');
    await waitFor(() => expect(router.state.location.pathname).toBe('/hq/dashboard'));
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
  });
});
