import { createFileRoute, redirect } from '@tanstack/react-router';
import { homeRedirect, requireAuth } from '@/lib/guards';

/** "/" has no page of its own: send people to their console, or to the login page. */
export const Route = createFileRoute('/')({
  beforeLoad: async ({ location }) => {
    requireAuth(location);
    throw (await homeRedirect()) ?? redirect({ to: '/login' });
  },
});
