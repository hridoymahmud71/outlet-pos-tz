import { cn } from '@/lib/cn';

/** Class lists of the Button (adapted from Sera UI), shared with things that must look like a button. */
export type ButtonVariant = 'default' | 'destructive' | 'outline' | 'secondary' | 'ghost' | 'link';
export type ButtonSize = 'default' | 'sm' | 'lg';

export const BASE =
  'relative inline-flex items-center justify-center overflow-hidden rounded-ui text-sm font-medium ' +
  'cursor-pointer select-none transition-transform duration-75 active:scale-[0.97] ' +
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ' +
  'disabled:pointer-events-none disabled:opacity-50';

export const VARIANT: Record<ButtonVariant, string> = {
  default: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  destructive: 'bg-danger text-white hover:opacity-90',
  outline: 'border border-border bg-transparent text-foreground hover:bg-surface-2',
  secondary: 'bg-surface-2 text-foreground hover:bg-border',
  ghost: 'text-foreground hover:bg-surface-2',
  link: 'text-primary underline-offset-4 hover:underline',
};

export const SIZE: Record<ButtonSize, { text: string; icon: string }> = {
  default: { text: 'h-control px-4', icon: 'size-control p-0' },
  sm: { text: 'h-9 px-3', icon: 'size-9 p-0' },
  lg: { text: 'h-14 px-8', icon: 'size-14 p-0' },
};

/** The class list of a button, for things that must look like one but are not (a router Link). */
export const buttonClasses = (variant: ButtonVariant = 'default', size: ButtonSize = 'default', iconOnly = false) =>
  cn(BASE, 'gap-2', VARIANT[variant], iconOnly ? SIZE[size].icon : SIZE[size].text);

