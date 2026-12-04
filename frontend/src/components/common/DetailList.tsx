import type { ReactNode } from 'react';

export interface DetailItem {
  label: string;
  value: ReactNode;
}

/** A read-only list of label and value pairs: the body of every "view" page. Presentational. */
export function DetailList({ items }: { items: DetailItem[] }) {
  return (
    <dl className="card grid gap-x-6 gap-y-4 p-4 sm:grid-cols-2">
      {items.map(({ label, value }) => (
        <div key={label} className="min-w-0">
          <dt className="text-xs font-medium uppercase tracking-wide text-muted">{label}</dt>
          <dd className="mt-1 break-words text-sm">{value || <span className="text-muted">Not set</span>}</dd>
        </div>
      ))}
    </dl>
  );
}

/** A code-style value for identifiers such as slugs and SKUs. */
export const Mono = ({ children }: { children: ReactNode }) => (
  <code className="rounded bg-surface-2 px-1.5 py-0.5 text-xs">{children}</code>
);
