/** Display only. Money stays an exact decimal string everywhere else. */
export const formatMoney = (amount: string | number) =>
  new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', currencyDisplay: 'narrowSymbol' }).format(
    Number(amount)
  );

/** A date for people to read. A missing or invalid value shows as an empty string instead of crashing the page. */
export const formatDateTime = (iso?: string | null) => {
  const date = iso ? new Date(iso) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
};
