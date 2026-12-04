import type { TopProductsByOutlet } from '@/types/api';
import { TopProductsTable } from './TopProductsTable';

interface Props {
  report: TopProductsByOutlet;
  /** Only these outlets are shown, in this order (the dashboard's top outlets by revenue). */
  outletSlugs: string[];
}

/** The best sellers of the shown outlets, one small table each. Presentational. */
export function TopProductsPanel({ report, outletSlugs }: Props) {
  const shown = outletSlugs.flatMap((slug) => report.outlets.filter((outlet) => outlet.outlet_slug === slug));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {shown.map((outlet) => (
        <section key={outlet.outlet_slug} className="card p-4">
          <h4 className="mb-2 font-medium">{outlet.outlet_name}</h4>
          <TopProductsTable products={outlet.products} />
        </section>
      ))}
    </div>
  );
}
