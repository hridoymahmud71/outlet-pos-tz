/** Display only. Money stays an exact decimal string everywhere else. */
export const formatMoney = (amount: string | number) =>
  new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT', currencyDisplay: 'narrowSymbol' }).format(
    Number(amount)
  );

export const formatDateTime = (iso: string) =>
  new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(iso));
