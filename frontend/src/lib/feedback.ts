import { toApiError, wasReported } from './errors';
import { toast } from './toast';

/**
 * Shows a failed request as an error toast with the server's own explanation (and its detail lines, if any).
 * An error the API client already showed (no connection, a server fault, an expired session) is skipped, so
 * the person never sees the same problem twice.
 */
export const showError = (error: unknown, prefix?: string) => {
  if (wasReported(error)) return;
  const { message, errors } = toApiError(error);
  const text = errors.length ? `${message}: ${errors.join('; ')}` : message;
  toast.error(prefix ? `${prefix}: ${text}` : text);
};
