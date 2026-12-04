import { createRouter, type RouterHistory } from '@tanstack/react-router';
import { onUnauthorized } from '@/lib/api';
import { queryClient } from '@/lib/queryClient';
import { routeTree } from '@/routeTree.gen';

/** Tests pass a memory history; the app uses the browser one. */
export const createAppRouter = (history?: RouterHistory) =>
  createRouter({
    routeTree,
    history,
    context: { queryClient },
    defaultPreload: 'intent',
    scrollRestoration: true,
  });

export const router = createAppRouter();

// A 401 on a signed-in session: drop cached server data and go to the login page.
onUnauthorized(() => {
  queryClient.clear();
  void router.navigate({ to: '/login', search: { redirect: router.state.location.href } });
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
