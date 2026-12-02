import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { fieldErrors, toApiError } from './errors';

/**
 * Puts server validation errors on their form fields.
 * Returns the message to show above the form when no field could be matched, else null.
 */
export function applyApiError<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: readonly Path<T>[]
): string | null {
  const apiError = toApiError(error);
  const mapped = fieldErrors(apiError.errors, fields);
  const names = Object.keys(mapped) as Path<T>[];
  names.forEach((name) => setError(name, { message: mapped[name] }));
  return names.length > 0 ? null : apiError.message;
}
