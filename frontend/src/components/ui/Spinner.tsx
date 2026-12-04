/**
 * Adapted from Sera UI "Loaders" (MIT, https://github.com/seraui/seraui): "Classic Spin" and "Dots Bounce".
 * Sera ships these as copy-paste snippets with a fixed orange colour; here they are components that
 * take their colour from the surrounding text (currentColor) so every console theme works.
 */
import { cn } from '@/lib/cn';

export type SpinnerSize = 'xs' | 'sm' | 'md' | 'lg';

const SIZE: Record<SpinnerSize, string> = {
  xs: 'size-3.5',
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-10',
};

/** A ring that spins. Decorative: put the words for screen readers next to it, or pass `label`. */
export function Spinner({ size = 'md', className, label }: { size?: SpinnerSize; className?: string; label?: string }) {
  return (
    <svg
      role={label ? 'status' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('animate-spin', SIZE[size], className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

/** Three bouncing dots, used where a whole area is loading. Decorative. */
export function DotsLoader({ className }: { className?: string }) {
  return (
    <div aria-hidden className={cn('flex items-center gap-1.5', className)}>
      <span className="size-2.5 animate-bounce rounded-full bg-current [animation-delay:-0.3s]" />
      <span className="size-2.5 animate-bounce rounded-full bg-current [animation-delay:-0.15s]" />
      <span className="size-2.5 animate-bounce rounded-full bg-current" />
    </div>
  );
}
