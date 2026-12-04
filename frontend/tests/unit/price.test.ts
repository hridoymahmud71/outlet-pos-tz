import { isZeroPrice } from '@/lib/price';

describe('isZeroPrice', () => {
  it.each(['0', '0.0', '0.00', ' 0 ', '000'])('treats %j as a price of nothing', (value) => {
    expect(isZeroPrice(value)).toBe(true);
  });

  it.each(['', undefined, '0.5', '10', '0.001', 'abc', '-0', '1.00'])('does not warn for %j', (value) => {
    expect(isZeroPrice(value)).toBe(false);
  });
});
