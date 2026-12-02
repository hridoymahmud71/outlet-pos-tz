/**
 * Trimmed from Sera UI "Badge" (MIT, https://github.com/seraui/seraui).
 * Kept: sizes, shapes, left/right icons, loading and dismiss. Dropped: the animations,
 * fixed positioning and glass effects (they need extra Tailwind config we do not have).
 * Colour comes from the className, e.g. "bg-success/15 text-success".
 */
import { forwardRef, useState, type HTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { Loader2, X } from 'lucide-react';
import { cn } from '@/lib/cn';

export type BadgeSize = 'xs' | 'sm' | 'md' | 'lg';
export type BadgeShape = 'pill' | 'square';

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  size?: BadgeSize;
  shape?: BadgeShape;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
  loading?: boolean;
  onDismiss?: (event: MouseEvent<HTMLButtonElement>) => void;
}

const SIZE: Record<BadgeSize, string> = {
  xs: 'px-1.5 py-0.5 text-xs',
  sm: 'px-2.5 py-0.5 text-xs',
  md: 'px-3 py-1.5 text-sm',
  lg: 'px-4 py-2 text-base',
};
const SHAPE: Record<BadgeShape, string> = { pill: 'rounded-full', square: 'rounded-md' };

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { size = 'sm', shape = 'pill', iconLeft, iconRight, loading, onDismiss, className, children, ...props },
  ref
) {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;
  return (
    <span
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center gap-1 font-medium',
        SIZE[size],
        SHAPE[shape],
        !className?.includes('bg-') && 'bg-surface-2 text-foreground',
        loading && 'cursor-wait',
        className
      )}
      {...props}
    >
      {loading ? <Loader2 className="size-3.5 animate-spin" aria-hidden /> : iconLeft}
      {children}
      {iconRight}
      {onDismiss && (
        <button
          type="button"
          aria-label="Remove"
          className="-mr-1 rounded-full p-0.5 hover:bg-foreground/10"
          onClick={(event) => {
            event.stopPropagation();
            setDismissed(true);
            onDismiss(event);
          }}
        >
          <X className="size-3" />
        </button>
      )}
    </span>
  );
});
