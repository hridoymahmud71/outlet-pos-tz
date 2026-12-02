import { endOfBusinessDay, isTimeZone, startOfBusinessDay } from '../../src/utils/date.utils';

describe('business day boundaries', () => {
  it('starts a Dhaka day at 18:00 UTC the evening before', () => {
    expect(startOfBusinessDay('2026-12-03', 'Asia/Dhaka').toISOString()).toBe('2026-12-02T18:00:00.000Z');
    expect(endOfBusinessDay('2026-12-03', 'Asia/Dhaka').toISOString()).toBe('2026-12-03T18:00:00.000Z');
  });

  it('puts a sale made at 00:17 on 3 Dec in Dhaka on 3 Dec, not on 2 Dec', () => {
    const sale = Date.parse('2026-12-02T18:17:20Z');
    expect(sale).toBeGreaterThanOrEqual(startOfBusinessDay('2026-12-03', 'Asia/Dhaka').getTime());
    expect(sale).toBeLessThan(endOfBusinessDay('2026-12-03', 'Asia/Dhaka').getTime());
    expect(sale).toBeGreaterThanOrEqual(endOfBusinessDay('2026-12-02', 'Asia/Dhaka').getTime());
  });

  it('handles a zone with a half-hour offset', () => {
    expect(startOfBusinessDay('2026-03-11', 'Asia/Kolkata').toISOString()).toBe('2026-03-10T18:30:00.000Z');
  });

  it('is plain UTC for UTC, and works west of it', () => {
    expect(startOfBusinessDay('2026-03-11', 'UTC').toISOString()).toBe('2026-03-11T00:00:00.000Z');
    expect(startOfBusinessDay('2026-12-03', 'America/New_York').toISOString()).toBe('2026-12-03T05:00:00.000Z');
  });

  it('keeps midnight on the days the clocks change (a 23 hour and a 25 hour day)', () => {
    // New York springs forward on 2026-03-08 (EST to EDT) and falls back on 2026-11-01 (EDT to EST).
    expect(startOfBusinessDay('2026-03-08', 'America/New_York').toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(startOfBusinessDay('2026-03-09', 'America/New_York').toISOString()).toBe('2026-03-09T04:00:00.000Z');
    const short = endOfBusinessDay('2026-03-08', 'America/New_York').getTime() - startOfBusinessDay('2026-03-08', 'America/New_York').getTime();
    expect(short / 3600000).toBe(23);

    expect(startOfBusinessDay('2026-11-01', 'America/New_York').toISOString()).toBe('2026-11-01T04:00:00.000Z');
    expect(startOfBusinessDay('2026-11-02', 'America/New_York').toISOString()).toBe('2026-11-02T05:00:00.000Z');
    const long = endOfBusinessDay('2026-11-01', 'America/New_York').getTime() - startOfBusinessDay('2026-11-01', 'America/New_York').getTime();
    expect(long / 3600000).toBe(25);
  });

  it('ends a month and a year correctly', () => {
    expect(endOfBusinessDay('2026-02-28', 'UTC').toISOString()).toBe('2026-03-01T00:00:00.000Z');
    expect(endOfBusinessDay('2026-12-31', 'UTC').toISOString()).toBe('2027-01-01T00:00:00.000Z');
  });
});

describe('isTimeZone', () => {
  it('accepts real zones, such as the one a browser reports', () => {
    for (const zone of ['Asia/Dhaka', 'UTC', 'America/New_York', 'Europe/London']) expect(isTimeZone(zone)).toBe(true);
  });

  it('rejects anything else', () => {
    for (const zone of ['Mars/Olympus', 'dhaka time', '', '../etc']) expect(isTimeZone(zone)).toBe(false);
  });
});
