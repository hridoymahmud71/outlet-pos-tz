import { afterEach, describe, expect, it, vi } from 'vitest';
import { browserTimeZone } from '@/lib/timeZone';

afterEach(() => vi.restoreAllMocks());

describe('browserTimeZone', () => {
  it('is the zone the browser reports, a name the server accepts', () => {
    const zone = browserTimeZone();
    expect(zone).toBe(Intl.DateTimeFormat().resolvedOptions().timeZone);
    expect(() => new Intl.DateTimeFormat('en-US', { timeZone: zone })).not.toThrow();
  });

  it('is undefined when the browser cannot say, so the server falls back to the business zone', () => {
    vi.spyOn(Intl, 'DateTimeFormat').mockImplementation(() => {
      throw new Error('no Intl');
    });
    expect(browserTimeZone()).toBeUndefined();
  });
});
