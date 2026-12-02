import { createFileRoute } from '@tanstack/react-router';
import { ShoppingCart } from 'lucide-react';
import { requirePermission } from '@/lib/guards';
import { PERM } from '@/lib/permissions';
import { PosPage } from '@/pages/PosPage/PosPage';

export const Route = createFileRoute('/_authed/outlet/$outletSlug/pos/')({
  staticData: { permission: PERM.POS_SELL, nav: { label: 'Point of sale', order: 1, icon: ShoppingCart } },
  beforeLoad: () => requirePermission(PERM.POS_SELL),
  component: PosPage,
});
