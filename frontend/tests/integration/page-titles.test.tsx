import { screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { formatPageTitle } from '@/hooks/usePageTitle';
import { hqSession, openApp, server, signIn, setupTestServer } from '../helpers/app';

setupTestServer();

const empty = { status: 200, message: 'OK', data: [], meta: { currentPage: 1, totalPages: 1, totalItems: 0 } };

describe('browser tab title', () => {
  it('formats the title with the app name', () => {
    expect(formatPageTitle('Products')).toBe('Products · OutletPOS');
    expect(formatPageTitle()).toBe('OutletPOS');
  });

  it('shows Sign in on the login page', async () => {
    await openApp('/login');
    await waitFor(() => expect(document.title).toBe('Sign in · OutletPOS'));
  });

  it('follows the page when the user navigates', async () => {
    server.use(
      http.get('*/api/v1/products', () => HttpResponse.json(empty)),
      http.get('*/api/v1/products/categories', () => HttpResponse.json({ status: 200, message: 'OK', data: [] })),
      http.get('*/api/v1/outlets', () => HttpResponse.json(empty))
    );
    signIn(hqSession(['catalog.manage', 'outlets.manage']));
    const router = await openApp('/hq/products');
    await waitFor(() => expect(document.title).toBe('Products · OutletPOS'));

    await router.navigate({ to: '/hq/outlets' });
    await waitFor(() => expect(document.title).toBe('Outlets · OutletPOS'));
  });

  it('uses the outlet name on the outlet detail page', async () => {
    server.use(
      http.get('*/api/v1/outlets/gulshan', () =>
        HttpResponse.json({
          status: 200,
          message: 'OK',
          data: { slug: 'gulshan', code: 'GUL', name: 'Gulshan', status: 'ACTIVE', status_changed_at: '2026-01-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z' },
        })
      ),
      http.get('*/api/v1/outlets/gulshan/managers', () => HttpResponse.json({ status: 200, message: 'OK', data: [] }))
    );
    signIn(hqSession(['outlets.manage']));
    await openApp('/hq/outlets/gulshan');
    await screen.findByRole('heading', { name: 'Gulshan' });
    expect(document.title).toBe('Gulshan · OutletPOS');
  });

  it('shows No access on the forbidden page', async () => {
    signIn(hqSession([]));
    await openApp('/forbidden');
    await waitFor(() => expect(document.title).toBe('No access · OutletPOS'));
  });

  it('shows Page not found for an unknown address', async () => {
    signIn(hqSession([]));
    await openApp('/nothing-here');
    await waitFor(() => expect(document.title).toBe('Page not found · OutletPOS'));
  });
});
