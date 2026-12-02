import '@tanstack/react-router';

/** What a route can declare in its staticData. The sidebars are built from this. */
declare module '@tanstack/react-router' {
  interface StaticDataRouteOption {
    /** Holding any one of these codes opens the page. Omit = any signed-in user. */
    permission?: string | readonly string[];
    /** Present = shown in the sidebar of its console. */
    nav?: { label: string; order?: number };
  }
}
