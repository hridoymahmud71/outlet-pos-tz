import { createFileRoute, Link } from '@tanstack/react-router';
import { ShieldAlert } from 'lucide-react';
import { cn } from '@/lib/cn';
import { buttonClasses } from '@/components/ui/button-styles';
import { usePageTitle } from '@/hooks/usePageTitle';

export const Route = createFileRoute('/forbidden')({
  component: Forbidden,
});

function Forbidden() {
  usePageTitle('No access');
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <ShieldAlert className="mx-auto size-10 text-warning" aria-hidden />
        <h1 className="page-title mt-3">You do not have access to this page</h1>
        <p className="mt-2 text-muted">Ask your manager if you need it.</p>
        <Link to="/" className={cn(buttonClasses(), 'mt-4')}>
          Back to my home page
        </Link>
      </div>
    </div>
  );
}
