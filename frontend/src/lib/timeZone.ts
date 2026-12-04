/**
 * The time zone the browser is set to, as an IANA name such as Asia/Dhaka, read with the built-in
 * Intl (no library). The lists that filter by day send it, so the day picked is the day the page shows.
 * Undefined when the browser cannot say; the server then uses the business time zone.
 */
export const browserTimeZone = (): string | undefined => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
};
