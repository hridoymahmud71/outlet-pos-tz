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
