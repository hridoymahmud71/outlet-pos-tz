import { Store } from 'lucide-react';

export function Brand({ title }: { title: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
        <Store className="size-5" />
      </span>
      <span className="truncate text-base font-semibold tracking-tight">{title}</span>
    </div>
  );
}
