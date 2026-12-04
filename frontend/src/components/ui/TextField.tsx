import { forwardRef, useId, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/cn';

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  /** A heads-up that does not stop the form: shown only while there is no error. */
  warning?: string;
}

/** Label + input + error message, wired together for screen readers. */
export const TextField = forwardRef<HTMLInputElement, Props>(function TextField(
  { label, error, warning, className, id, ...rest },
  ref
) {
  const auto = useId();
  const inputId = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={inputId} className="field-label">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : warning ? `${inputId}-warning` : undefined}
        className={cn('input', error && 'input-invalid')}
        {...rest}
      />
      {error && (
        <p id={`${inputId}-error`} role="alert" className="field-error">
          {error}
        </p>
      )}
      {!error && warning && (
        <p id={`${inputId}-warning`} role="status" className="mt-1 text-sm text-warning">
          {warning}
        </p>
      )}
    </div>
  );
});
