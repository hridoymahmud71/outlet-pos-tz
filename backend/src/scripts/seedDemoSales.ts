import { randomUUID } from 'crypto';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.config';
import { PAYMENT_METHOD } from '../constants/status.constant';
import { Outlet, Sale, User } from '../models';
import { reportsRepository } from '../modules/reports/reports.repository';
import { salesService } from '../modules/sales/sales.service';
import { businessDay } from '../utils/date.utils';
import { parseArgs } from './cli.utils';

/**
 * Demo sales for the dashboards, made through the real sale code (stock, receipt numbers,
 * prices and voids all behave exactly as at the till).
 *
 *   npm run seed:demo-sales               refuses if any sale exists
 *   npm run seed:demo-sales -- --force    adds more even if sales exist
 *   npm run seed:demo-sales -- --days 30  how far back to go (default 14)
 *
 * Every product keeps at least 30% of the stock it started with, so the till is never left empty.
 * Needs `npm run seed:demo` first. Sales are dated over the past days (oldest first, so receipt
 * numbers follow the dates), and the daily report table is rebuilt at the end. Event listeners are
 * not registered here, so no audit lines are written for these sales: run `npm run seed:demo-audit`
 * afterwards to fill the audit log. Same run, same data: the
 * random numbers come from a fixed seed. Demo and development databases only.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

/** Small deterministic random number generator, so reruns on a fresh database give the same demo. */
const makeRandom = (seed: number) => {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

interface OutletPlan {
  slug: string;
  cashier: string;
  manager: string;
  /** Average sales per day. */
  busyness: number;
  /** Every Nth sale is voided. */
  voidEvery: number;
}

const PLANS: OutletPlan[] = [
  { slug: 'gulshan', cashier: 'gulshan-cashier', manager: 'gulshan-manager', busyness: 6, voidEvery: 17 },
  { slug: 'dhanmondi', cashier: 'dhanmondi-salesman', manager: 'dhanmondi-manager', busyness: 4, voidEvery: 13 },
];

interface Sellable {
  product_slug: string;
  quantity: number;
}

/** What the till could sell right now: active and assigned, or on clearance with stock left. */
const sellableNow = (outletId: number) =>
  sequelize.query<Sellable>(
    `SELECT p.slug AS product_slug, i.quantity
       FROM outlet_products op
       JOIN products p ON p.id = op.product_id
       JOIN outlet_inventory i ON i.outlet_id = op.outlet_id AND i.product_id = op.product_id
      WHERE op.outlet_id = :outletId AND op.is_active
        AND i.quantity > 0
        AND p.status IN ('ACTIVE', 'DISCONTINUED')
      ORDER BY p.slug`,
    { replacements: { outletId }, type: QueryTypes.SELECT }
  );

/** Each product keeps at least this share of the stock it started with, so the till still has things to sell. */
const KEEP_SHARE = 0.3;

const userId = async (username: string) => {
  const user = await User.findOne({ where: { username } });
  if (!user) throw new Error(`Demo user "${username}" not found. Run: npm run seed:demo`);
  return user.id;
};

const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const days = Math.min(Math.max(Number(args.days ?? 14) || 14, 1), 90);

  if (!args.force && (await Sale.count()) > 0) {
    throw new Error('Sales already exist. Use --force to add more.');
  }

  const random = makeRandom(20260203);
  // The stock each outlet started with (taken before its first sale), and so how much must stay.
  const keep = new Map<number, Map<string, number>>();
  const keepFor = async (outletId: number) => {
    let floors = keep.get(outletId);
    if (!floors) {
      floors = new Map((await sellableNow(outletId)).map((row) => [row.product_slug, Math.ceil(row.quantity * KEEP_SHARE)]));
      keep.set(outletId, floors);
    }
    return floors;
  };
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)];
  const now = Date.now();
  let created = 0;
  let voided = 0;

  // Oldest day first, so a later receipt number is always a later date.
  for (let back = days; back >= 1; back -= 1) {
    for (const plan of PLANS) {
      const outlet = await Outlet.findOne({ where: { slug: plan.slug } });
      if (!outlet) throw new Error(`Demo outlet "${plan.slug}" not found. Run: npm run seed:demo`);
      const cashierId = await userId(plan.cashier);
      const managerId = await userId(plan.manager);

      const count = Math.max(1, Math.round(plan.busyness * (0.6 + random() * 0.8)));
      // Spread the day's sales across the trading hours, in order.
      const times = Array.from({ length: count }, () => random()).sort((a, b) => a - b);

      for (const slot of times) {
        const floors = await keepFor(outlet.id);
        // Only what is above the part that must stay.
        const available = (await sellableNow(outlet.id))
          .map((row) => ({ ...row, quantity: row.quantity - (floors.get(row.product_slug) ?? 0) }))
          .filter((row) => row.quantity > 0);
        if (available.length === 0) break;

        const lineCount = Math.min(available.length, 1 + Math.floor(random() * 3));
        const chosen = new Set<string>();
        const items = [];
        for (let i = 0; i < lineCount; i += 1) {
          const line = pick(available);
          if (chosen.has(line.product_slug)) continue;
          chosen.add(line.product_slug);
          items.push({
            product_slug: line.product_slug,
            quantity: Math.min(line.quantity, 1 + Math.floor(random() * 2)),
          });
        }

        const { sale } = await salesService.create(outlet, { id: cashierId }, randomUUID(), {
          payment_method: random() < 0.6 ? PAYMENT_METHOD.CASH : PAYMENT_METHOD.CARD,
          items,
        });
        created += 1;

        // 11:00 to 20:00 local-ish: 05:00 to 14:00 UTC, on the day `back` days ago.
        const dayStart = new Date(now - back * DAY_MS);
        dayStart.setUTCHours(5, 0, 0, 0);
        const soldAt = new Date(dayStart.getTime() + slot * 9 * 60 * 60 * 1000);
        await Sale.update({ created_at: soldAt }, { where: { outlet_id: outlet.id, receipt_no: sale.receipt_no } });

        if (created % plan.voidEvery === 0) {
          await salesService.void(outlet, { id: managerId }, sale.receipt_no, { reason: 'Customer changed their mind' });
          await Sale.update({ voided_at: new Date(soldAt.getTime() + 20 * 60 * 1000) }, { where: { outlet_id: outlet.id, receipt_no: sale.receipt_no } });
          voided += 1;
        }
      }
    }
  }

  const from = businessDay(new Date(now - days * DAY_MS));
  const to = businessDay(new Date(now));
  await reportsRepository.rebuildRange(from, to);
  console.log(`Created ${created} sales (${voided} voided) from ${from} to ${to}, and rebuilt the daily report table.`);
};

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
