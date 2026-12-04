import { describe, expect, it } from 'vitest';
import { titleizeSlug } from '@/hooks/useOutletName';

describe('titleizeSlug', () => {
  it('makes an address name readable', () => {
    expect(titleizeSlug('gulshan')).toBe('Gulshan');
    expect(titleizeSlug('new-market')).toBe('New Market');
    expect(titleizeSlug('dhanmondi-27')).toBe('Dhanmondi 27');
  });

  it('copes with odd input', () => {
    expect(titleizeSlug('')).toBe('');
    expect(titleizeSlug('--a--')).toBe('A');
  });
});
