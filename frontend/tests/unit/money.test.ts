import { describe, expect, it } from 'vitest';
import { fromCents, toCents } from '@/lib/money';

describe('money helpers', () => {
  it('turns a decimal string into whole cents and back', () => {
    expect(toCents('1850.50')).toBe(185050);
    expect(fromCents(185050)).toBe('1850.50');
    expect(fromCents(5)).toBe('0.05');
  });

  it('avoids floating point drift', () => {
    // 0.1 + 0.2 is 0.30000000000000004 as floats; as cents it is exact.
    expect(fromCents(toCents('0.10') + toCents('0.20'))).toBe('0.30');
    expect(toCents('19.99') * 3).toBe(5997);
  });
});
