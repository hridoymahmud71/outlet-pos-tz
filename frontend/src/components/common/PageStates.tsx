import type { ReactNode } from 'react';
import { toApiError } from '@/lib/errors';
import { Button } from '@/components/ui/Button';
import { DotsLoader } from '@/components/ui/Spinner';

export function LoadingState({ label = 'Loading' }: { label?: string }) {
  return (
    <div role="status" className="grid place-items-center gap-2 py-16 text-muted">
      <DotsLoader />
      <span>{label}...</span>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="py-16 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mt-1 text-sm text-muted">{children}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="py-16 text-center">
      <p className="font-medium text-danger">{toApiError(error).message}</p>
      {onRetry && (
        <Button variant="outline" className="mt-3" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  );
}
