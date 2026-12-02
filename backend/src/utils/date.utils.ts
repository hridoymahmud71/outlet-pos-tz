import { ENV_CONFIG } from '../config/env.config';

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: ENV_CONFIG.BUSINESS_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** The business day (YYYY-MM-DD in BUSINESS_TZ) a moment belongs to. */
export const businessDay = (moment: Date | string): string =>
  formatter.format(new Date(moment));

export const today = () => businessDay(new Date());

/** A real calendar day written YYYY-MM-DD (2026-02-30 is rejected). */
export const isDay = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

/** Whole days from `from` to `to`, both included. */
export const daysBetween = (from: string, to: string): number =>
  Math.round(
    (Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000
  ) + 1;

/** How far ahead of UTC a time zone is at a given moment, in milliseconds (Dhaka: +6 hours). */
const zoneOffsetMs = (instant: number, timeZone: string) => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(instant));
  const part = (type: string) => Number(parts.find((p) => p.type === type)!.value);
  const wallAsUtc = Date.UTC(part('year'), part('month') - 1, part('day'), part('hour'), part('minute'), part('second'));
  return wallAsUtc - Math.floor(instant / 1000) * 1000;
};

/**
 * The moment a business day begins: midnight (00:00) of that day in the business time zone.
 * Days in lists and filters are business days, the same as in the reports, so a sale made at
 * 00:17 on 3 Dec in Dhaka belongs to 3 Dec, not to 2 Dec as UTC would say.
 */
export const startOfBusinessDay = (day: string, timeZone: string = ENV_CONFIG.BUSINESS_TZ): Date => {
  const wall = Date.parse(`${day}T00:00:00Z`); // the wall clock reading, taken as UTC for the arithmetic
  const first = wall - zoneOffsetMs(wall, timeZone);
  // Take the offset again at the guess, so a day on which the clocks change still starts at midnight.
  return new Date(wall - zoneOffsetMs(first, timeZone));
};

/** The moment just after a business day ends: where the next business day begins. */
export const endOfBusinessDay = (day: string, timeZone: string = ENV_CONFIG.BUSINESS_TZ): Date => {
  const next = new Date(Date.parse(`${day}T00:00:00Z`) + 86400000).toISOString().slice(0, 10);
  return startOfBusinessDay(next, timeZone);
};

/** True for a real IANA time zone name such as Asia/Dhaka or UTC (the browser reports its own like this). */
export const isTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};
