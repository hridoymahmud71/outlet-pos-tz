import { useSyncExternalStore } from 'react';

export type ToastKind = 'success' | 'error' | 'info' | 'warning';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
  duration: number;
  /** Toasts with the same key are one message: a new one replaces the old instead of stacking. */
  key?: string;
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
  // The same message again (an outage makes many requests fail at once) replaces its toast, so there is one.
  if (options.key) {
    const same = toasts.find((t) => t.key === options.key);
    if (same) remove(same.id);
  }
  const id = nextId++;
  const duration = DURATION[kind];
  toasts = [...toasts, { id, kind, message, duration, key: options.key }];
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
 * - warning: it worked or can go on, but needs attention ("Stock changed", "Your session has expired").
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
