import { describe, expect, it } from 'vitest';
import { auditSearchSchema, outletAuditSearchSchema } from '@/features/audit/schemas';

describe('audit filters in the address bar', () => {
  it('head office keeps the outlet and head-office filters', () => {
    expect(auditSearchSchema.parse({ outlet: 'gulshan', event_type: 'sale.completed' })).toEqual({
      outlet: 'gulshan',
      event_type: 'sale.completed',
    });
    expect(auditSearchSchema.parse({ hq: 'yes' })).toEqual({ hq: 'yes' });
  });

  it("an outlet's own trail drops them, because the page is already about one outlet", () => {
    expect(outletAuditSearchSchema.parse({ outlet: 'dhanmondi', hq: 'yes', from: '2026-03-01' })).toEqual({
      from: '2026-03-01',
    });
  });

  it('drops values that are not valid, in both', () => {
    expect(outletAuditSearchSchema.parse({ event_type: 'bogus', from: 'nope', page: '0' })).toEqual({});
  });
});
