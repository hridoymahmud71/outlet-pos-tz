/**
 * Adapted from Sera UI "Basic Tabs" (MIT, https://github.com/seraui/seraui).
 * Changes: controlled (the page owns the selected tab, so it can live in the URL), theme tokens,
 * arrow keys move between tabs, and the panel is linked to its tab with aria attributes.
 * The tab list is the animated part; the page renders its own panel content.
 */
import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/cn';

export interface TabItem {
  id: string;
  label: string;
}

interface TabsProps {
  items: TabItem[];
  value: string;
  onChange: (id: string) => void;
  className?: string;
  /** Extra classes for the panel, for example to make it scroll on its own. */
  panelClassName?: string;
  children: ReactNode;
}

export function Tabs({ items, value, onChange, className, panelClassName, children }: TabsProps) {
  const base = useId();
  const tabId = (id: string) => `${base}-tab-${id}`;
  const panelId = `${base}-panel`;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = items.findIndex((item) => item.id === value);
    const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = items[(index + step + items.length) % items.length];
    onChange(next.id);
    document.getElementById(tabId(next.id))?.focus();
  };

  return (
    <div className={className}>
      <div role="tablist" onKeyDown={onKeyDown} className="flex overflow-x-auto border-b border-border">
        {items.map((item) => {
          const selected = item.id === value;
          return (
            <button
              key={item.id}
              id={tabId(item.id)}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={panelId}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(item.id)}
              className={cn(
                'relative whitespace-nowrap px-4 py-3 text-sm font-medium transition-colors',
                'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                selected ? 'text-foreground' : 'text-muted hover:text-foreground'
              )}
            >
              {item.label}
              {selected && (
                <motion.span
                  layoutId={`${base}-indicator`}
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
                  transition={{ duration: 0.25, ease: 'easeOut' }}
                />
              )}
            </button>
          );
        })}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={tabId(value)} className={cn('pt-4', panelClassName)}>
        {children}
      </div>
    </div>
  );
}
