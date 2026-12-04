import { useSyncExternalStore } from 'react';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  duration: number;
  /** Toasts with the same key are one message: a new one replaces the old instead of stacking. */
  key?: string;
  /** Counts how often this toast was shown again in place; the card restarts its progress bar on a change. */
  stamp: number;
}

export interface ToastOptions {
  key?: string;
}

/** How long each kind stays: good news is quick, anything the person must act on or read lingers. */
const DURATION: Record<ToastKind, number> = { success: 3500, info: 5000, warning: 6000, error: 6500 };

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const timers = new Map<number, ReturnType<typeof setTimeout>>();
const emit = () => listeners.forEach((listener) => listener());

const remove = (id: number) => {
  clearTimeout(timers.get(id));
  timers.delete(id);
  toasts = toasts.filter((t) => t.id !== id);
  emit();
};

const add = (kind: ToastKind, message: string, options: ToastOptions = {}) => {
  const duration = DURATION[kind];
  // The same message again (an outage makes many requests fail at once) updates its toast in place, so there is
  // one card, and it does not slide out and in again each time.
  const same = options.key ? toasts.find((t) => t.key === options.key) : undefined;
  if (same) {
    clearTimeout(timers.get(same.id));
    toasts = toasts.map((t) => (t.id === same.id ? { ...t, kind, message, duration, stamp: t.stamp + 1 } : t));
    timers.set(
      same.id,
      setTimeout(() => remove(same.id), duration)
    );
    emit();
    return;
  }
  const id = nextId++;
  toasts = [...toasts, { id, kind, message, duration, key: options.key, stamp: 0 }];
  emit();
  timers.set(
    id,
    setTimeout(() => remove(id), duration)
  );
};

/**
 * The messages shown at the corner of the screen.
 * - success: something the person did worked ("Product created").
 * - info: something worth knowing that is neither good nor bad ("This sale was already recorded").
 * - warning: it worked or can go on, but needs attention ("Stock changed", "You were signed out").
 * - error: it did not work, and why ("Cannot reach the server").
 */
export const toast = {
  success: (message: string, options?: ToastOptions) => add('success', message, options),
  info: (message: string, options?: ToastOptions) => add('info', message, options),
  warning: (message: string, options?: ToastOptions) => add('warning', message, options),
  error: (message: string, options?: ToastOptions) => add('error', message, options),
  dismiss: remove,
  /** Tests only. */
  clear: () => {
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
    toasts = [];
    emit();
  },
};

export const useToasts = () =>
  useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => toasts
  );
