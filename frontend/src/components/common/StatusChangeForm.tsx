import { useState } from 'react';
import { Button } from '@/components/ui/Button';

interface Props<S extends string> {
  current: S;
  /** The statuses the entity may move to from `current`. */
  options: readonly S[];
  labelOf: (status: S) => string;
  helpOf: (status: S) => string;
  /** The status that cannot be undone; its button turns red. */
  finalStatus?: S;
  finalLabel?: string;
  pending: boolean;
  onConfirm: (status: S) => void;
  onCancel: () => void;
}

/** Radio list of the allowed next statuses with a confirm button. Presentational and shared by products and outlets. */
export function StatusChangeForm<S extends string>({
  current,
  options,
  labelOf,
  helpOf,
  finalStatus,
  finalLabel = 'Confirm',
  pending,
  onConfirm,
  onCancel,
}: Props<S>) {
  const [next, setNext] = useState<S | null>(null);
  const isFinal = next !== null && next === finalStatus;

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">
        Now: <strong>{labelOf(current)}</strong>. Choose what it becomes.
      </p>
      <fieldset className="space-y-2">
        <legend className="sr-only">New status</legend>
        {options.map((status) => (
          <label key={status} className="card flex cursor-pointer items-start gap-3 p-3">
            <input
              type="radio"
              name="status"
              value={status}
              checked={next === status}
              onChange={() => setNext(status)}
              className="mt-1"
            />
            <span>
              <span className="block font-medium">{labelOf(status)}</span>
              <span className="block text-sm text-muted">{helpOf(status)}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button
          variant={isFinal ? 'destructive' : 'default'}
          disabled={!next}
          loading={pending}
          onClick={() => next && onConfirm(next)}
        >
          {isFinal ? finalLabel : 'Change status'}
        </Button>
      </div>
    </div>
  );
}
