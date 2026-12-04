import * as yup from 'yup';
import { isDay, isTimeZone } from './date.utils';
import { fromCents, toCents } from './money.utils';

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/;

/**
 * A non-negative money amount with at most 2 decimals. Clients may send 1650, 1650.5 or
 * "1650.50"; valid values are normalised to the exact string "1650.50" (never a float).
 * Anything with more than 2 decimals (10.999) is rejected, not rounded.
 */
export const moneySchema = () =>
  yup
    .string()
    .transform((value, original) =>
      typeof original === 'number' ? String(original) : value
    )
    .trim()
    .transform((value) =>
      MONEY_PATTERN.test(value ?? '') ? fromCents(toCents(value)) : value
    )
    .matches(MONEY_PATTERN, 'must be an amount of 0 or more with at most 2 decimals');

/** A calendar day like 2026-03-31, used by the date range filters. */
export const daySchema = () =>
  yup
    .string()
    .test('is-day', 'must be a real date like 2026-03-31', (value) =>
      value === undefined || value === null ? true : isDay(value)
    );

/**
 * The time zone in which a viewer counts days, as the browser reports it (Asia/Dhaka). Optional:
 * without it the filters use the business time zone (BUSINESS_TZ).
 */
export const timeZoneSchema = () =>
  yup
    .string()
    .trim()
    .max(64)
    .test('is-time-zone', 'must be a valid IANA time zone such as Asia/Dhaka', (value) =>
      value === undefined || value === null || value === '' ? true : isTimeZone(value)
    );
