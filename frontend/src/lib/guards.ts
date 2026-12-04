import { redirect } from '@tanstack/react-router';
import { getProfile } from '@/features/auth/api';
import { toast } from '@/lib/toast';
import { store } from '@/store';
import { setProfile } from '@/store/authSlice';
import { hasAny } from './permissions';

/** Signed in? Otherwise go to /login and come back afterwards. */
export const requireAuth = (location: { href: string }) => {
  if (!store.getState().auth.token) {
    throw redirect({ to: '/login', search: { redirect: location.href } });
  }
};

/** The refresh of this page load: for which token, and the request still running or done. */
let refreshing: { token: string; done: Promise<void> } | null = null;

// A sign-out starts over, so the next session is refreshed too.
store.subscribe(() => {
  if (!store.getState().auth.token) refreshing = null;
});

/**
 * Reads who the user is and what they may do from the server, once per page load and token.
 * Permissions are saved in the browser at login, so without this a role change made by an admin
 * would stay invisible until the user signs out and in again. Callers that arrive while the request
 * is running wait for that same request (the router asks more than once), so no guard runs with
 * the old permissions. A failure never blocks the page: the saved permissions are used and the next
 * page load tries again, and a rejected token signs the user out through the API client.
 */
export const refreshProfile = (): Promise<void> => {
  const { token } = store.getState().auth;
  if (!token) return Promise.resolve();
  const current = refreshing;
  if (current && current.token === token) return current.done;
  const done = (async () => {
    try {
      const before = [...store.getState().auth.permissions].sort().join(',');
    const profile = await getProfile();
    store.dispatch(setProfile(profile));
    if ([...profile.permissions].sort().join(',') !== before) {
      toast.info('Your access was updated by an administrator.', { key: 'access' });
    }
    } catch {
      refreshing = null;
    }
  })();
  refreshing = { token, done };
  return done;
};

/** Holds at least one of the codes? Otherwise /forbidden. */
export const requirePermission = (required?: string | readonly string[]) => {
  if (!hasAny(store.getState().auth.permissions, required)) {
    throw redirect({ to: '/forbidden' });
  }
};

/** Where a signed-in user lands: HQ users on the dashboard, outlet users on their outlet. */
export const homeRedirect = () => {
  const { user } = store.getState().auth;
  if (user?.outlet) {
    return redirect({ to: '/outlet/$outletSlug/pos', params: { outletSlug: user.outlet.slug } });
  }
  return redirect({ to: '/hq/dashboard' });
};
