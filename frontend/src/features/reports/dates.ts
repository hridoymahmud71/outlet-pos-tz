const pad = (value: number) => String(value).padStart(2, '0');
const toDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** The last `days` days including today, as inclusive YYYY-MM-DD days. */
export const lastDays = (days: number, now = new Date()) => {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - (days - 1));
  return { from: toDay(start), to: toDay(now) };
};

/** "3 Feb" for a chart axis, from a YYYY-MM-DD day (no timezone shift). */
export const shortDay = (day: string) => {
  const [year, month, date] = day.split('-').map(Number);
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' }).format(new Date(year!, month! - 1, date));
};
