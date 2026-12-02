import { render } from '@testing-library/react';
import { RouterProvider, createMemoryHistory } from '@tanstack/react-router';
import { setupServer } from 'msw/node';
import { Providers } from '@/app/Providers';
import { createAppRouter } from '@/app/router';
import { queryClient } from '@/lib/queryClient';
import { toast } from '@/lib/toast';
import { store } from '@/store';
import { logout, setSession } from '@/store/authSlice';
import type { LoginResult } from '@/types/api';

export const server = setupServer();

export const hqSession = (permissions: string[]): LoginResult => ({
  token: 'hq-token',
  expires_at: '2030-01-01T00:00:00Z',
  user: { username: 'admin', name: 'HQ Admin', email: 'a@x.test', outlet: null, roles: [] },
  permissions,
});

/** Call from a test file: starts MSW and cleans state after each test. */
export const setupTestServer = () => {
  beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    store.dispatch(logout());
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
