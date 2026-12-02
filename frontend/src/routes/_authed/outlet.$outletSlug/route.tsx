import { createFileRoute, redirect } from '@tanstack/react-router';
import { ConsoleShell } from '@/components/common/ConsoleShell';
import { store } from '@/store';

/** Outlet console. Outlet users may only open their own outlet; HQ users may open any. */
export const Route = createFileRoute('/_authed/outlet/$outletSlug')({
  beforeLoad: ({ params }) => {
    const outlet = store.getState().auth.user?.outlet;
    if (outlet && outlet.slug !== params.outletSlug) throw redirect({ to: '/forbidden' });
  },
  component: () => <ConsoleShell console="outlet" title="OutletPOS Store" />,
});
