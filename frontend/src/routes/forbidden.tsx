import { useEffect } from 'react';
import { createFileRoute, Link, useRouter } from '@tanstack/react-router';
import { ShieldAlert } from 'lucide-react';
import { useSignOut } from '@/features/auth/hooks';
import { cn } from '@/lib/cn';
import { refreshAccessNow } from '@/lib/guards';
import { firstOpenPath } from '@/lib/landing';
import { useAppSelector } from '@/store/hooks';
import { Button } from '@/components/ui/Button';
import { buttonClasses } from '@/components/ui/button-styles';
import { usePageTitle } from '@/hooks/usePageTitle';

export const Route = createFileRoute('/forbidden')({
  component: Forbidden,
});

function Forbidden() {
  usePageTitle('No access');
  const router = useRouter();
  const signOut = useSignOut();
  const { user, permissions } = useAppSelector((state) => state.auth);
  // This page may be reached with permissions saved a while ago: look again, so the message and the buttons are true.
  useEffect(() => {
    void refreshAccessNow(0);
  }, []);
  // Only offer "home" when there is a page to go to; with no role at all it would just bring them back here.
  const prefix = user?.outlet ? '/outlet/$outletSlug/' : '/hq/';
  const hasHome = !!user && !!firstOpenPath(Object.values(router.routesByPath), prefix, permissions);
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <ShieldAlert className="mx-auto size-10 text-warning" aria-hidden />
        <h1 className="page-title mt-3">You do not have access to this page</h1>
        <p className="mt-2 text-muted">
          {user && !hasHome
            ? 'Your account has no access to any page yet. Ask your manager or an administrator to give you a role.'
            : 'Ask your manager if you need it.'}
        </p>
        <div className="mt-4 flex justify-center gap-2">
          {hasHome && (
            <Link to="/" className={cn(buttonClasses())}>
              Back to my home page
            </Link>
          )}
          {user && (
            <Button variant="outline" onClick={() => void signOut()}>
              Sign out
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
