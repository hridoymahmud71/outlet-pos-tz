import { AxiosError, type AxiosResponse } from 'axios';
import { fieldErrors, toApiError } from '@/lib/errors';
import { hasAny } from '@/lib/permissions';

describe('hasAny', () => {
  const held = ['sales.view', 'pos.sell'];

  it('allows when no permission is required', () => {
    expect(hasAny(held)).toBe(true);
    expect(hasAny([], [])).toBe(true);
  });

  it('allows when the user holds any one of the codes', () => {
    expect(hasAny(held, 'pos.sell')).toBe(true);
    expect(hasAny(held, ['sales.void', 'sales.view'])).toBe(true);
  });

  it('refuses when the user holds none of them', () => {
    expect(hasAny(held, 'sales.void')).toBe(false);
    expect(hasAny([], 'pos.sell')).toBe(false);
  });
});

describe('toApiError', () => {
  const failure = (status: number, data: unknown) =>
    new AxiosError('failed', 'ERR', undefined, undefined, { status, data } as AxiosResponse);

  it('reads the backend message and error list', () => {
    const error = toApiError(failure(400, { message: 'Validation error', errors: ['name is required'] }));
    expect(error).toEqual({ status: 400, message: 'Validation error', errors: ['name is required'] });
  });

  it('reports a network failure with status 0', () => {
    const error = toApiError(new AxiosError('Network Error'));
    expect(error.status).toBe(0);
    expect(error.message).toMatch(/cannot reach the server/i);
  });

  it('copes with a body that is not JSON', () => {
    expect(toApiError(failure(502, '<html>bad gateway</html>')).message).toBe('Something went wrong');
  });
});

describe('fieldErrors', () => {
  it('maps yup style messages to their field', () => {
    const result = fieldErrors(
      ['identifier is a required field', 'password must be at most 200 characters', 'other thing'],
      ['identifier', 'password']
    );
    expect(result).toEqual({
      identifier: 'identifier is a required field',
      password: 'password must be at most 200 characters',
    });
  });

  it('does not confuse a field with another that shares its start', () => {
    expect(fieldErrors(['name_extra is bad'], ['name'])).toEqual({});
  });
});

describe('formatDateTime', () => {
  it('formats a real date and never throws on a missing or invalid one', async () => {
    const { formatDateTime } = await import('@/lib/format');
    expect(formatDateTime('2026-02-03T10:00:00Z')).toMatch(/2026/);
    expect(formatDateTime('')).toBe('');
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime('not a date')).toBe('');
  });
});
