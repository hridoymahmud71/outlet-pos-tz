import * as yup from 'yup';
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
    .matches(MONEY_PATTERN, 'must be a positive amount with at most 2 decimals');
