export interface DemoAccount {
  label: string;
  role: string;
  username: string;
}

/** Seeded demo users (see backend seedDemo). One HQ admin and a manager for each outlet. */
export const DEMO_ACCOUNTS: readonly DemoAccount[] = [
  { label: 'HQ Admin', role: 'All outlets, catalog and reports', username: 'admin' },
  { label: 'Gulshan Manager', role: 'Outlet console', username: 'gulshan-manager' },
  { label: 'Dhanmondi Manager', role: 'Outlet console', username: 'dhanmondi-manager' },
];

/**
 * The demo box shows only when VITE_DEMO_PASSWORD is set, so a real deployment simply leaves it unset.
 * Anything in VITE_* is public in the built bundle, which is fine for a shared demo password and nothing else.
 */
export const demoPassword: string | undefined = import.meta.env.VITE_DEMO_PASSWORD || undefined;
