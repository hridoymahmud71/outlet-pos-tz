import { createFileRoute, redirect } from '@tanstack/react-router';
import { ConsoleShell } from '@/components/common/ConsoleShell';
import { store } from '@/store';

/** HQ console. Outlet users are sent to their own outlet. */
export const Route = createFileRoute('/_authed/hq')({
  beforeLoad: () => {
    const outlet = store.getState().auth.user?.outlet;
    if (outlet) {
      throw redirect({ to: '/outlet/$outletSlug/pos', params: { outletSlug: outlet.slug } });
    }
  },
  component: () => <ConsoleShell console="hq" title="OutletPOS HQ" />,
});
