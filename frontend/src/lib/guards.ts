import { redirect } from '@tanstack/react-router';
import { getProfile } from '@/features/auth/api';
import { toast } from '@/lib/toast';
import { store } from '@/store';
import { setProfile } from '@/store/authSlice';
import { firstOpenPath } from './landing';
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
      await applyProfile();
    } catch {
      refreshing = null;
    }
  })();
  refreshing = { token, done };
  return done;
};

/** Reads the profile into the store. True when the permissions are not what they were (and says so once). */
const applyProfile = async (): Promise<boolean> => {
  const before = [...store.getState().auth.permissions].sort().join(',');
  const profile = await getProfile();
  store.dispatch(setProfile(profile));
  const changed = [...profile.permissions].sort().join(',') !== before;
  if (changed) toast.info('Your access was updated by an administrator.', { key: 'access' });
  return changed;
};

let lastForced = 0;
/**
 * Checks the permissions again right now, without a page load. Called when the server refuses something
 * (a 403 may mean an administrator just took a permission away) and when the browser tab comes back to the front.
 * If they changed, the menu follows by itself and the router checks the open page again, so someone who lost a
 * page is sent away from it. At most once every few seconds; a failure keeps the saved permissions.
 */
export const refreshAccessNow = async (minGapMs = 3000): Promise<void> => {
  const { token } = store.getState().auth;
  if (!token || Date.now() - lastForced < minGapMs) return;
  lastForced = Date.now();
  try {
    if (await applyProfile()) {
      const { router } = await import('@/app/router');
      await router.invalidate();
    }
  } catch {
    // Offline or a rejected token: the API client reports those itself.
  }
};

/** Re-checks the permissions when the person comes back to this tab, at most every 30 seconds. */
export const startAccessWatch = () => {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void refreshAccessNow(30_000);
  });
};

/** Holds at least one of the codes? Otherwise /forbidden. */
export const requirePermission = (required?: string | readonly string[]) => {
  if (!hasAny(store.getState().auth.permissions, required)) {
    throw redirect({ to: '/forbidden' });
  }
};

/**
 * Where a signed-in user lands: the first page of their console that their permissions allow. HQ users start on
 * the dashboard when they may see it, an outlet user on the till, but a stock keeper starts on inventory and a
 * user admin on Users, so nobody lands on "No access". With no page open at all they see the no-access page.
 * The router is loaded here, not at the top, because the routes import this file.
 */
export const homeRedirect = async () => {
  const { user, permissions } = store.getState().auth;
  if (!user) return undefined;
  const { router } = await import('@/app/router');
  const routes = Object.values(router.routesByPath);
  if (user.outlet) {
    const to = firstOpenPath(routes, '/outlet/$outletSlug/', permissions);
    return to
      ? redirect({ to: to as never, params: { outletSlug: user.outlet.slug } as never })
      : redirect({ to: '/forbidden' });
  }
  const to = firstOpenPath(routes, '/hq/', permissions);
  return redirect({ to: (to ?? '/forbidden') as never });
};
