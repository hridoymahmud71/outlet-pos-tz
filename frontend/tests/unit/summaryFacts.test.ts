import { describe, expect, it } from 'vitest';
import { summaryFacts } from '@/features/reports/summaryFacts';
import type { OutletSummary } from '@/types/api';

const make = (revenues: string[], total: string): OutletSummary => ({
  outlet: { slug: 'x', name: 'X' },
  from: '2026-01-01',
  to: '2026-01-03',
  total_revenue: total,
  total_units: 0,
  days: revenues.map((revenue, i) => ({ date: `2026-01-0${i + 1}`, revenue, units: 0 })),
  top_products: [],
});

describe('summaryFacts', () => {
  it('finds the best day and the average over every day, quiet ones included', () => {
    const facts = summaryFacts(make(['100.00', '0.00', '250.50'], '350.50'));
    expect(facts.bestDay).toEqual({ date: '2026-01-03', revenue: '250.50' });
    expect(facts.dailyAverage).toBe('116.83'); // 350.50 / 3 = 116.8333...
  });

  it('takes the earliest of equal best days', () => {
    expect(summaryFacts(make(['90.00', '90.00', '10.00'], '190.00')).bestDay?.date).toBe('2026-01-01');
  });

  it('has no best day, and a zero average, when nothing was sold', () => {
    const facts = summaryFacts(make(['0.00', '0.00'], '0.00'));
    expect(facts.bestDay).toBeNull();
    expect(facts.dailyAverage).toBe('0.00');
  });

  it('does not divide by zero for an empty range', () => {
    expect(summaryFacts(make([], '0.00')).dailyAverage).toBe('0.00');
  });

  it('adds in whole cents, with no floating point drift', () => {
    expect(summaryFacts(make(['0.10', '0.20'], '0.30')).dailyAverage).toBe('0.15');
  });
});
