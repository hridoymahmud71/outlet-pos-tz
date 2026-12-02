import { createFileRoute, Link } from '@tanstack/react-router';
import { ShieldAlert } from 'lucide-react';

export const Route = createFileRoute('/forbidden')({
  component: Forbidden,
});

function Forbidden() {
  return (
    <div className="grid min-h-dvh place-items-center p-6 text-center">
      <div>
        <ShieldAlert className="mx-auto size-10 text-warning" aria-hidden />
        <h1 className="page-title mt-3">You do not have access to this page</h1>
        <p className="mt-2 text-muted">Ask your manager if you need it.</p>
        <Link to="/" className="btn btn-primary mt-4">
          Back to my home page
        </Link>
      </div>
    </div>
  );
}
