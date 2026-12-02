import { createFileRoute, redirect } from '@tanstack/react-router';
import { OutletLayout } from '@/consoles/outlet/OutletLayout';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { store } from '@/store';

/**
 * Outlet console. Outlet users may only open their own outlet. An HQ user (no outlet of their own)
 * may open any outlet, but only with the "outlets.access" permission: a Super Admin has it by default,
 * an HQ auditor has to be given it.
 */
export const Route = createFileRoute('/_authed/outlet/$outletSlug')({
  beforeLoad: ({ params }) => {
    const outlet = store.getState().auth.user?.outlet;
    if (outlet) {
      if (outlet.slug !== params.outletSlug) throw redirect({ to: '/forbidden' });
      return;
    }
    requirePermission(PERM.OUTLETS_ACCESS);
  },
  component: OutletLayout,
});
