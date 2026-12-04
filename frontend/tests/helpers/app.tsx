import { render } from '@testing-library/react';
import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { Providers } from '@/app/Providers';
import { createAppRouter } from '@/app/router';
import { queryClient } from '@/lib/queryClient';
import { toast } from '@/lib/toast';
import { store } from '@/store';
import { logout, setSession } from '@/store/authSlice';
import { resetPos } from '@/store/posSlice';
import type { LoginResult, OutletStatus } from '@/types/api';

const reportMeta = { cached: false, generated_at: '2026-02-03T10:00:00Z' };
const report = (data: unknown) => HttpResponse.json({ status: 200, message: 'OK', data, meta: reportMeta });

/** Empty reports for every test, so landing on the dashboard never hits an unhandled request. */
export const defaultReportHandlers = [
  http.get('*/api/v1/reports/revenue-by-outlet', () =>
    report({ from: '2026-01-01', to: '2026-01-14', total_revenue: '0.00', total_units: 0, outlets: [] })
  ),
  http.get('*/api/v1/reports/top-products', () =>
    report({ from: '2026-01-01', to: '2026-01-14', limit: 5, outlets: [] })
  ),
];

/** GET /auth/me answers with what the session already holds, so a refresh changes nothing unless a test says so. */
const meHandler = http.get('*/api/v1/auth/me', () =>
  HttpResponse.json({
    status: 200,
    message: 'OK',
    data: { user: store.getState().auth.user, permissions: store.getState().auth.permissions },
  })
);

/** Handlers every test starts with: empty reports and a profile that matches the session. */
export const defaultHandlers = [...defaultReportHandlers, meHandler];

export const server = setupServer(...defaultHandlers);

export const hqSession = (permissions: string[]): LoginResult => ({
  token: 'hq-token',
  expires_at: '2030-01-01T00:00:00Z',
  user: { username: 'admin', name: 'HQ Admin', email: 'a@x.test', outlet: null, roles: [] },
  permissions,
});

/** A signed-in outlet user (a cashier by default). */
export const outletSession = (
  permissions: string[] = ['pos.sell'],
  outlet: { slug: string; name: string; status: OutletStatus } = { slug: 'gulshan', name: 'Gulshan', status: 'ACTIVE' },
  username = 'gulshan-cashier'
): LoginResult => ({
  token: 'outlet-token',
  expires_at: '2030-01-01T00:00:00Z',
  user: { username, name: 'Gulshan Cashier', email: 'c@x.test', outlet, roles: [] },
  permissions,
});

/** Call from a test file: starts MSW and cleans state after each test. */
export const setupTestServer = () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    store.dispatch(logout());
    store.dispatch(resetPos());
    queryClient.clear();
    toast.clear();
  });
  afterAll(() => server.close());
};

export const signIn = (session: LoginResult) => store.dispatch(setSession(session));

/** Renders the real app at a path, with an in-memory address bar. */
export const openApp = async (path: string) => {
  const router = createAppRouter(createMemoryHistory({ initialEntries: [path] }));
  render(
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  );
  await router.load();
  return router;
};
