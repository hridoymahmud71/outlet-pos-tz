import { describe, expect, it } from 'vitest';
import { splitTopOutlets, TOP_OUTLETS } from '@/features/reports/topOutlets';

const outlet = (name: string, revenue: string, units = 1) => ({
  outlet_slug: name.toLowerCase(),
  outlet_name: name,
  revenue,
  units,
});

describe('splitTopOutlets', () => {
  it('keeps every outlet, best first, when there are no more than the limit', () => {
    const { top, others } = splitTopOutlets([outlet('B', '10.00'), outlet('A', '30.00'), outlet('C', '20.00')]);
    expect(top.map((o) => o.outlet_name)).toEqual(['A', 'C', 'B']);
    expect(others).toBeNull();
  });

  it('keeps the five best and adds up the rest exactly', () => {
    const outlets = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((name, index) =>
      outlet(name, `${(7 - index) * 100}.10`, index + 1)
    );
    const { top, others } = splitTopOutlets(outlets);
    expect(top).toHaveLength(TOP_OUTLETS);
    expect(top.map((o) => o.outlet_name)).toEqual(['A', 'B', 'C', 'D', 'E']);
    // F = 200.10, G = 100.10 -> 300.20, units 6 + 7
    expect(others).toEqual({ count: 2, revenue: '300.20', units: 13 });
  });

  it('adds cents without floating point drift', () => {
    const outlets = [
      ...['A', 'B', 'C', 'D', 'E'].map((name) => outlet(name, '999.00')),
      outlet('F', '0.10'),
      outlet('G', '0.20'),
    ];
    expect(splitTopOutlets(outlets).others?.revenue).toBe('0.30');
  });

  it('breaks ties by name, so the picture does not shuffle', () => {
    const { top } = splitTopOutlets([outlet('Zed', '5.00'), outlet('Amy', '5.00')]);
    expect(top.map((o) => o.outlet_name)).toEqual(['Amy', 'Zed']);
  });

  it('handles no outlets at all', () => {
    expect(splitTopOutlets([])).toEqual({ top: [], others: null });
  });
});
