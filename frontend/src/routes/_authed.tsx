import { createFileRoute, Outlet } from '@tanstack/react-router';
import { refreshProfile, requireAuth } from '@/lib/guards';

/** Everything under this layout needs a signed-in user, whose permissions are refreshed once per page load. */
export const Route = createFileRoute('/_authed')({
  beforeLoad: async ({ location }) => {
    requireAuth(location);
    await refreshProfile();
  },
  component: Outlet,
});
