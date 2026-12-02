import { redirect } from '@tanstack/react-router';
import { store } from '@/store';
import { hasAny } from './permissions';

/** Signed in? Otherwise go to /login and come back afterwards. */
export const requireAuth = (location: { href: string }) => {
  if (!store.getState().auth.token) {
    throw redirect({ to: '/login', search: { redirect: location.href } });
  }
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
