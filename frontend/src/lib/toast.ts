import { useSyncExternalStore } from 'react';

export interface Toast {
  id: number;
  kind: 'success' | 'error';
  message: string;
  duration: number;
}

let toasts: Toast[] = [];
let nextId = 1;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((listener) => listener());

const remove = (id: number) => {
  toasts = toasts.filter((t) => t.id !== id);
  emit();
};

const add = (kind: Toast['kind'], message: string) => {
  const id = nextId++;
  const duration = kind === 'error' ? 6000 : 3500;
  toasts = [...toasts, { id, kind, message, duration }];
  emit();
  setTimeout(() => remove(id), duration);
};

export const toast = {
  success: (message: string) => add('success', message),
  error: (message: string) => add('error', message),
  dismiss: remove,
  /** Tests only. */
  clear: () => {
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
