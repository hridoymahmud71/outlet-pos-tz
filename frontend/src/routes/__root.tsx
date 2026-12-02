import { createRootRouteWithContext, Link, Outlet } from '@tanstack/react-router';
import type { QueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/cn';
import { buttonClasses } from '@/components/ui/button-styles';
import { Toaster } from '@/components/common/Toaster';
import { usePageTitle } from '@/hooks/usePageTitle';

function NotFound() {
  usePageTitle('Page not found');
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <h1 className="page-title">Page not found</h1>
        <p className="mt-2 text-muted">That address does not exist.</p>
        <Link to="/" className={cn(buttonClasses(), 'mt-4')}>
          Go home
        </Link>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  component: () => (
    <>
      <Outlet />
      <Toaster />
    </>
  ),
  notFoundComponent: NotFound,
});
