/**
 * Adapted from Sera UI "Dropdown Menu" (MIT, https://github.com/seraui/seraui).
 * Changes: theme tokens; items are real buttons (Sera used <a href="#">); the trigger reports
 * aria-expanded; Escape and a click outside close it; focus returns to the trigger.
 */
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface MenuContext {
  close: () => void;
}
const Context = createContext<MenuContext | null>(null);

interface DropdownMenuProps {
  /** What the user clicks. Rendered inside a button. */
  trigger: ReactNode;
  triggerLabel: string;
  triggerClassName?: string;
  align?: 'left' | 'right';
  children: ReactNode;
}

export function DropdownMenu({ trigger, triggerLabel, triggerClassName, align = 'right', children }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <Context.Provider value={{ close }}>
      <div ref={root} className="relative inline-block text-left">
        <button
          ref={button}
          type="button"
          aria-label={triggerLabel}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          className={triggerClassName}
          onClick={() => setOpen((value) => !value)}
        >
          {trigger}
        </button>
        {open && (
          <div
            id={menuId}
            role="menu"
            className={cn(
              'absolute z-50 mt-2 w-64 rounded-2xl border border-border bg-surface p-2 text-foreground shadow-xl',
              align === 'right' ? 'right-0 origin-top-right' : 'left-0 origin-top-left'
            )}
          >
            {children}
          </div>
        )}
      </div>
    </Context.Provider>
  );
}

interface ItemProps {
  children: ReactNode;
  onSelect?: () => void;
  active?: boolean;
  destructive?: boolean;
}

export function DropdownMenuItem({ children, onSelect, active, destructive }: ItemProps) {
  const menu = useContext(Context);
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => {
        onSelect?.();
        menu?.close();
      }}
      className={cn(
        'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors',
        'hover:bg-surface-2 focus-visible:bg-surface-2 focus-visible:outline-none',
        active && 'bg-surface-2',
        destructive && 'text-danger'
      )}
    >
      {children}
    </button>
  );
}

export const DropdownMenuSeparator = () => <div role="separator" className="my-2 h-px bg-border" />;

export const DropdownMenuLabel = ({ children }: { children: ReactNode }) => (
  <div className="px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">{children}</div>
);
