import { createFileRoute, Outlet } from '@tanstack/react-router';
import { requireAuth } from '@/lib/guards';

/** Everything under this layout needs a signed-in user. */
export const Route = createFileRoute('/_authed')({
  beforeLoad: ({ location }) => requireAuth(location),
  component: Outlet,
});
