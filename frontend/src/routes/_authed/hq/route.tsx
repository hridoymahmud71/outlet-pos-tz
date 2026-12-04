import { createFileRoute } from '@tanstack/react-router';
import { HqLayout } from '@/consoles/hq/HqLayout';
import { homeRedirect } from '@/lib/guards';
import { store } from '@/store';

/** HQ console. Outlet users are sent to their own outlet. */
export const Route = createFileRoute('/_authed/hq')({
  beforeLoad: async () => {
    if (store.getState().auth.user?.outlet) throw await homeRedirect();
  },
  component: HqLayout,
});
