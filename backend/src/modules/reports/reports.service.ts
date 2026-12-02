import createError from 'http-errors';
import { Cached, remember } from '../../cache/cache.service';
import { Outlet } from '../../models';
import { daysBetween, today } from '../../utils/date.utils';
import { fromCents, toCents } from '../../utils/money.utils';
import { reportsRepository } from './reports.repository';
import { RangeQuery, TopProductsQuery } from './reports.validation';

const MAX_DAYS = 366;
const DEFAULT_DAYS = 30;
/** A range that includes today still changes, so it is cached briefly. History barely changes. */
const LIVE_TTL = 60;
const HISTORY_TTL = 3600;

export const ALL_OUTLETS_TAG = 'reports:all-outlets';
export const outletTag = (outletId: number) => `reports:outlet:${outletId}`;

const addDays = (day: string, days: number) => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

const resolveRange = (query: RangeQuery) => {
  const to = query.to ?? today();
  const from = query.from ?? addDays(to, -(DEFAULT_DAYS - 1));
  const errors: string[] = [];
  if (!errors.length && from > to) errors.push('from must not be after to');
  if (!errors.length && daysBetween(from, to) > MAX_DAYS) {
    errors.push(`the range can be at most ${MAX_DAYS} days`);
  }
  if (errors.length) throw createError(400, 'Validation error', { errors });
  return { from, to, ttl: to >= today() ? LIVE_TTL : HISTORY_TTL };
};

const money = (value: string | number) => fromCents(toCents(String(value)));
const sumCents = (values: string[]) =>
  values.reduce((total, value) => total + toCents(value), 0);

const toMeta = <T>(result: Cached<T>) => ({
  cached: result.cached,
  generated_at: result.generated_at,
});

type TopRow = Awaited<ReturnType<typeof reportsRepository.topProducts>>[number];
const toTopProduct = (row: TopRow) => ({
  rank: row.rank,
  product_slug: row.product_slug,
  sku: row.sku,
  name: row.product_name,
  quantity: row.quantity,
  revenue: money(row.revenue),
});

class ReportsService {
  /** Revenue of every outlet, biggest first. Counts COMPLETED sales only (voids are out). */
  async revenueByOutlet(query: RangeQuery) {
    const { from, to, ttl } = resolveRange(query);
    const result = await remember(
      `revenue-by-outlet:${from}:${to}`,
      { ttlSeconds: ttl, tags: [ALL_OUTLETS_TAG], fresh: query.fresh === 'yes' },
      async () => {
        const rows = await reportsRepository.revenueByOutlet(from, to);
        return {
          from,
          to,
          total_revenue: fromCents(sumCents(rows.map((row) => row.revenue))),
          total_units: rows.reduce((sum, row) => sum + row.units, 0),
          outlets: rows.map((row) => ({
            outlet_slug: row.slug,
            outlet_name: row.name,
            revenue: money(row.revenue),
            units: row.units,
          })),
        };
      }
    );
    return { data: result.value, meta: toMeta(result) };
  }

  /** Top N products of every outlet (outlets without sales are listed with no products). */
  async topProducts(query: TopProductsQuery) {
    const { from, to, ttl } = resolveRange(query);
    const limit = query.limit;
    const result = await remember(
      `top-products:${from}:${to}:${limit}`,
      { ttlSeconds: ttl, tags: [ALL_OUTLETS_TAG], fresh: query.fresh === 'yes' },
      async () => {
        const [rows, outlets] = await Promise.all([
          reportsRepository.topProducts(from, to, limit),
          reportsRepository.outlets(),
        ]);
        return {
          from,
          to,
          limit,
          outlets: outlets.map((outlet) => ({
            outlet_slug: outlet.slug,
            outlet_name: outlet.name,
            products: rows.filter((row) => row.outlet_slug === outlet.slug).map(toTopProduct),
          })),
        };
      }
    );
    return { data: result.value, meta: toMeta(result) };
  }

  /** One outlet: totals, a value for every day of the range, and its best sellers. */
  async outletSummary(outlet: Outlet, query: RangeQuery) {
    const { from, to, ttl } = resolveRange(query);
    const result = await remember(
      `outlet-summary:${outlet.id}:${from}:${to}`,
      {
        ttlSeconds: ttl,
        tags: [outletTag(outlet.id)],
        fresh: query.fresh === 'yes',
      },
      async () => {
        const [totals, top] = await Promise.all([
          reportsRepository.dailyTotals(outlet.id, from, to),
          reportsRepository.topProducts(from, to, 5, outlet.id),
        ]);
        const byDay = new Map(totals.map((row) => [row.day, row]));
        const days = [];
        for (let i = 0; i < daysBetween(from, to); i += 1) {
          const date = addDays(from, i);
          const row = byDay.get(date);
          days.push({
            date,
            revenue: row ? money(row.revenue) : '0.00',
            units: row?.units ?? 0,
          });
        }
        return {
          outlet: { slug: outlet.slug, name: outlet.name },
          from,
          to,
          total_revenue: fromCents(sumCents(totals.map((row) => row.revenue))),
          total_units: totals.reduce((sum, row) => sum + row.units, 0),
          days,
          top_products: top.map(toTopProduct),
        };
      }
    );
    return { data: result.value, meta: toMeta(result) };
  }
}

export const reportsService = new ReportsService();
