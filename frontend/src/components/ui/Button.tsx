/**
 * Adapted from Sera UI "Button" (MIT, https://github.com/seraui/seraui).
 * Changes: colours come from our theme tokens (so the HQ/Outlet themes and dark mode work),
 * the ripple keyframes live in styles/components.css instead of an injected <style> tag,
 * the focus ring is kept for keyboard users, `disabled` combines with `loading`, and the
 * default type is "button" so a click never submits a form by accident.
 */
import { forwardRef, useState, type ButtonHTMLAttributes, type MouseEvent, type ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { BASE, SIZE, VARIANT, type ButtonSize, type ButtonVariant } from './button-styles';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  iconLeft?: ReactNode;
  iconRight?: ReactNode;
}

interface Ripple {
  x: number;
  y: number;
  size: number;
  id: number;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant = 'default',
    size = 'default',
    loading = false,
    disabled,
    iconLeft,
    iconRight,
    children,
    onClick,
    type = 'button',
    ...props
  },
  ref
) {
  const [ripples, setRipples] = useState<Ripple[]>([]);
  const iconOnly = !children && Boolean(iconLeft || iconRight);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (loading) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const rippleSize = Math.max(rect.width, rect.height);
    const ripple: Ripple = {
      x: event.clientX - rect.left - rippleSize / 2,
      y: event.clientY - rect.top - rippleSize / 2,
      size: rippleSize,
      id: Date.now() + Math.random(),
    };
    setRipples((current) => [...current, ripple]);
    setTimeout(() => setRipples((current) => current.filter((r) => r.id !== ripple.id)), 700);
    onClick?.(event);
  };

  const rippleColor = variant === 'default' || variant === 'destructive' ? 'bg-white/30' : 'bg-foreground/10';

  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(BASE, VARIANT[variant], iconOnly ? SIZE[size].icon : SIZE[size].text, className)}
      onClick={handleClick}
      {...props}
    >
      <span className="relative z-10 flex items-center gap-2">
        {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : iconLeft}
        {children}
        {!loading && iconRight}
      </span>
      {!loading && (
        <span className="absolute inset-0 z-0" aria-hidden>
          {ripples.map((ripple) => (
            <span
              key={ripple.id}
              className={cn('animate-ripple absolute rounded-full', rippleColor)}
              style={{ left: ripple.x, top: ripple.y, width: ripple.size, height: ripple.size }}
            />
          ))}
        </span>
      )}
    </button>
  );
});
