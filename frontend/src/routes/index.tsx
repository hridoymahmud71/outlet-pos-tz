import { createFileRoute, redirect } from '@tanstack/react-router';
import { homeRedirect, requireAuth } from '@/lib/guards';

/** "/" has no page of its own: send people to their console, or to the login page. */
export const Route = createFileRoute('/')({
  beforeLoad: ({ location }) => {
    requireAuth(location);
    throw homeRedirect() ?? redirect({ to: '/login' });
  },
});
