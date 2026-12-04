import axios from 'axios';

export interface ApiError {
  status: number;
  message: string;
  errors: string[];
}

/** What a person is told when the request never got an answer (offline, server down, timeout). */
export const NETWORK_MESSAGE = 'Cannot reach the server. Check your connection.';

const reported = new WeakSet<object>();

/**
 * Remembers that an error was already shown to the person (the API client does it for network and server
 * failures), so the code that asked for the data does not show the same thing a second time.
 */
export const markReported = (error: unknown) => {
  if (typeof error === 'object' && error !== null) reported.add(error);
};
export const wasReported = (error: unknown) => typeof error === 'object' && error !== null && reported.has(error);

/** Turns any thrown value into {status, message, errors}. Network failures get status 0. */
export const toApiError = (error: unknown): ApiError => {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      return { status: 0, message: NETWORK_MESSAGE, errors: [] };
    }
    const body = error.response.data as { message?: string; errors?: unknown } | undefined;
    return {
      status: error.response.status,
      message: body?.message ?? 'Something went wrong',
      errors: Array.isArray(body?.errors)
        ? (body.errors as unknown[]).map((e) => (typeof e === 'string' ? e : JSON.stringify(e)))
        : [],
    };
  }
  return {
    status: 500,
    message: error instanceof Error ? error.message : 'Something went wrong',
    errors: [],
  };
};

/**
 * Backend validation errors are yup messages that start with the field name
 * ("identifier is a required field"). Splits them into {field: message}.
 */
export const fieldErrors = (errors: string[], fields: readonly string[]) => {
  const out: Record<string, string> = {};
  for (const message of errors) {
    const field = fields.find(
      (name) => message.startsWith(`${name} `) || message.startsWith(`${name}.`)
    );
    if (field && !out[field]) out[field] = message;
  }
  return out;
};
