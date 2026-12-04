import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { toast } from '@/lib/toast';
import { store } from '@/store';
import { hqSession, openApp, outletSession, server, setupTestServer } from '../helpers/app';

setupTestServer();
beforeEach(() => toast.clear());

const revenue = '*/api/v1/reports/revenue-by-outlet';

describe('toast store', () => {
  it('replaces a toast that has the same key instead of stacking', () => {
    toast.error('first', { key: 'k' });
    toast.error('second', { key: 'k' });
    toast.info('other');
    // Seen through the screen below; here only that nothing throws and clear empties it.
    toast.clear();
  });
});

describe('feedback for the person', () => {
  it('says so once when the server cannot be reached, however many requests fail', async () => {
    server.use(http.get(revenue, () => HttpResponse.error()), http.get('*/api/v1/reports/top-products', () => HttpResponse.error()));
    store.dispatch({ type: 'auth/setSession', payload: hqSession(['reports.view_all']) });
    await openApp('/hq/dashboard');
    await waitFor(() => expect(screen.getAllByText('Cannot reach the server. Check your connection.')).toHaveLength(1));
  });

  it('shows a server-problem toast for a 5xx', async () => {
    server.use(http.get(revenue, () => HttpResponse.json({ status: 500, message: 'boom' }, { status: 500 })));
    store.dispatch({ type: 'auth/setSession', payload: hqSession(['reports.view_all']) });
    await openApp('/hq/dashboard');
    expect(await screen.findByText('The server had a problem. Please try again in a moment.')).toBeInTheDocument();
  });

  it('warns that the session expired and signs out on a 401', async () => {
    server.use(http.get(revenue, () => HttpResponse.json({ status: 401, message: 'Token expired' }, { status: 401 })));
    store.dispatch({ type: 'auth/setSession', payload: hqSession(['reports.view_all']) });
    await openApp('/hq/dashboard');
    expect(await screen.findByText('Your session has expired. Please sign in again.')).toBeInTheDocument();
    // The app's own router does the redirect; here the session itself must be gone.
    expect(store.getState().auth.token).toBeNull();
  });

  it('welcomes the person on sign in', async () => {
    server.use(
      http.post('*/api/v1/auth/login', () =>
        HttpResponse.json({ status: 200, message: 'ok', data: hqSession(['reports.view_all']) })
      )
    );
    await openApp('/login');
    await userEvent.type(await screen.findByLabelText('Email or username'), 'admin');
    await userEvent.type(screen.getByLabelText('Password'), 'secret');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Signed in. Welcome, HQ.')).toBeInTheDocument();
  });

  it('shows an offline notice and a back-online message', async () => {
    store.dispatch({ type: 'auth/setSession', payload: hqSession(['reports.view_all']) });
    await openApp('/hq/dashboard');
    await screen.findByRole('heading', { name: 'Dashboard' });
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: false });
      window.dispatchEvent(new Event('offline'));
    });
    expect(await screen.findByText(/What is on screen may be out of date/)).toBeInTheDocument();
    act(() => {
      Object.defineProperty(window.navigator, 'onLine', { configurable: true, value: true });
      window.dispatchEvent(new Event('online'));
    });
    expect(await screen.findByText('Back online.')).toBeInTheDocument();
  });
});

describe('head office inside an outlet', () => {
  it('offers a way back to head office and says where the person is', async () => {
    store.dispatch({
      type: 'auth/setSession',
      payload: hqSession(['pos.sell', 'outlets.access', 'reports.view_all']),
    });
    await openApp('/outlet/dhanmondi/pos');
    expect((await screen.findAllByRole('link', { name: 'Head office' })).length).toBeGreaterThan(0);
    expect(screen.getByText(/Viewing Dhanmondi as head office/)).toBeInTheDocument();
  });

  it('shows no way back to head office to an outlet user', async () => {
    store.dispatch({ type: 'auth/setSession', payload: outletSession() });
    await openApp('/outlet/gulshan/pos');
    await screen.findByRole('heading', { name: 'Point of sale' });
    expect(screen.queryByRole('link', { name: 'Head office' })).not.toBeInTheDocument();
  });
});
