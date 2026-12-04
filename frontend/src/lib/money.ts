/**
 * Money is an exact decimal string everywhere (as the API sends it). To add or multiply it,
 * go through whole cents so floating point can never drift. The server stays the authority:
 * these totals are only a preview before checkout.
 */
export const toCents = (amount: string | number) => Math.round(Number(amount) * 100);

/** Whole cents back to a decimal string with two places, such as "1850.50". */
export const fromCents = (cents: number) => (cents / 100).toFixed(2);
