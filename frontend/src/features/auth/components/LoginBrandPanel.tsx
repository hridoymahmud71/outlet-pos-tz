import { BarChart3, Boxes, ShoppingBag, Store } from 'lucide-react';

const HIGHLIGHTS = [
  { icon: ShoppingBag, text: 'Fast checkout at every till' },
  { icon: Boxes, text: 'Stock that never goes below zero' },
  { icon: BarChart3, text: 'Live revenue and top sellers for HQ' },
];

export function LoginBrandPanel() {
  return (
    <section className="login-brand">
      <div className="relative z-10 flex items-center gap-3">
        <span className="grid size-11 place-items-center rounded-xl bg-white/15 backdrop-blur">
          <Store className="size-6" />
        </span>
        <span className="text-xl font-semibold tracking-tight">OutletPOS</span>
      </div>
      <div className="relative z-10 max-w-md">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight md:text-4xl">
          Every outlet, one calm place to run it from.
        </h1>
        <ul className="mt-6 space-y-3 text-white/85">
          {HIGHLIGHTS.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3">
              <Icon className="size-5 shrink-0" />
              {text}
            </li>
          ))}
        </ul>
      </div>
      <p className="relative z-10 text-sm text-white/60">Clothing retail point of sale</p>
    </section>
  );
}
