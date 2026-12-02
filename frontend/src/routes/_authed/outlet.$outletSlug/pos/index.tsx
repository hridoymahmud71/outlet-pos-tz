import { createFileRoute } from '@tanstack/react-router';
import { ShoppingCart } from 'lucide-react';
import { PERM } from '@/lib/permissions';
import { requirePermission } from '@/lib/guards';

export const Route = createFileRoute('/_authed/outlet/$outletSlug/pos/')({
  staticData: { permission: PERM.POS_SELL, nav: { label: 'Point of sale', order: 1, icon: ShoppingCart } },
  beforeLoad: () => requirePermission(PERM.POS_SELL),
  component: () => <h2 className="page-title">Point of sale</h2>,
});
