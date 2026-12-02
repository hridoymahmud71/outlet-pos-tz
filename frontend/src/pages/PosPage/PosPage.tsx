import { usePageTitle } from '@/hooks/usePageTitle';

export function PosPage() {
  usePageTitle('Point of sale');
  return <h2 className="page-title">Point of sale</h2>;
}
