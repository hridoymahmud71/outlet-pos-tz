import { randomUUID } from 'crypto';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/database.config';
import { OUTLET_STATUS, PAYMENT_METHOD } from '../constants/status.constant';
import { Outlet, Sale, User } from '../models';
import { reportsRepository } from '../modules/reports/reports.repository';
import { salesService } from '../modules/sales/sales.service';
import { businessDay } from '../utils/date.utils';
import { parseArgs } from './cli.utils';
import { makeRandom, outletsFor, parseScale, SCALES, ScaleName, slugOf, usernameOf } from './demoData';

/**
 * Demo sales for the dashboards, made through the real sale code (receipt numbers, prices, stock rules and
 * voids all behave exactly as at the till).
 *
 *   npm run seed:demo-sales                  history for the medium demo; refuses if any sale exists
 *   npm run seed:demo-sales -- --scale large small | medium | large, the same as seed:demo
 *   npm run seed:demo-sales -- --days 30     how far back to go (default depends on the scale, at most 120)
 *   npm run seed:demo-sales -- --force       adds more even if sales exist
 *
 * Needs `npm run seed:demo` first. Sales are dated over the past days, oldest first, so receipt numbers follow
 * the dates; busier on Fridays and Saturdays and in the evening, a few popular products and a few that
 * sell rarely, about 60% cash and 40% card, and an occasional void by the manager.
 *
 * Stock: while the history is made every product has plenty of stock, and at the end each quantity goes back
 * to what seed:demo set. So the demo still shows its mix of out-of-stock, low and healthy products,
 * and the sales do not eat the shelves. Outlets that are closed or temporarily closed are opened while their
 * history is made and put back afterwards.
 *
 * Event listeners are not registered here, so no audit lines are written for these sales: seed:demo-audit
 * fills the audit log afterwards. Same scale, same data: the random numbers come from a fixed seed.
 * Demo and development databases only.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Added to every quantity while the history is made, so no product runs out part-way. */
const STOCK_BUFFER = 1_000_000;
/** Friday and Saturday (UTC days 5 and 6) are the weekend. */
const WEEKEND_BOOST = 1.5;

interface Sellable {
  product_slug: string;
  weight: number;
}

const sellableFor = (outletId: number) =>
  sequelize.query<{ product_slug: string }>(
    `SELECT p.slug AS product_slug
       FROM outlet_products op
       JOIN products p ON p.id = op.product_id
      WHERE op.outlet_id = :outletId AND op.is_active AND p.status IN ('ACTIVE', 'DISCONTINUED')
      ORDER BY p.slug`,
    { replacements: { outletId }, type: QueryTypes.SELECT }
  );

const userId = async (username: string) => {
  const user = await User.findOne({ where: { username } });
  if (!user) throw new Error(`Demo user "${username}" not found. Run: npm run seed:demo`);
  return user.id;
};

export interface SeedSalesOptions {
  scale: ScaleName;
  days?: number;
  force: boolean;
}

export const seedDemoSales = async ({ scale, days: wantedDays, force }: SeedSalesOptions) => {
  const days = Math.min(Math.max(wantedDays ?? SCALES[scale].days, 1), 120);
  if (!force && (await Sale.count()) > 0) {
    throw new Error('Sales already exist. Use --force to add more.');
  }

  const random = makeRandom(20260203);
  const plans = outletsFor(scale).filter((def) => def.busyness > 0);
  const outlets = new Map<string, Outlet>();
  const reopened: { outlet: Outlet; status: Outlet['status'] }[] = [];
  const originalStock = new Map<number, Map<number, number>>();

  for (const def of plans) {
    const outlet = await Outlet.findOne({ where: { slug: slugOf(def.name) } });
    if (!outlet) throw new Error(`Demo outlet "${def.name}" not found. Run: npm run seed:demo`);
    outlets.set(def.code, outlet);
    if (outlet.status !== OUTLET_STATUS.ACTIVE) {
      reopened.push({ outlet, status: outlet.status });
      await outlet.update({ status: OUTLET_STATUS.ACTIVE });
    }
    const rows = await sequelize.query<{ product_id: number; quantity: number }>(
      'SELECT product_id, quantity FROM outlet_inventory WHERE outlet_id = :id',
      { replacements: { id: outlet.id }, type: QueryTypes.SELECT }
    );
    originalStock.set(outlet.id, new Map(rows.map((r) => [r.product_id, r.quantity])));
    await sequelize.query('UPDATE outlet_inventory SET quantity = quantity + :buffer WHERE outlet_id = :id', {
      replacements: { buffer: STOCK_BUFFER, id: outlet.id },
    });
  }

  try {
    // Who sells and who voids, per outlet; and which products sell well there (a few popular, many ordinary).
    const people = new Map<string, { sellers: number[]; manager: number }>();
    const catalogs = new Map<string, { items: Sellable[]; total: number }>();
    for (const def of plans) {
      people.set(def.code, {
        sellers: [await userId(usernameOf(def, 'seller')), await userId(usernameOf(def, 'assistant'))],
        manager: await userId(usernameOf(def, 'manager')),
      });
      const items = (await sellableFor(outlets.get(def.code)!.id)).map((row) => ({
        product_slug: row.product_slug,
        weight: 0.15 + random() ** 3 * 3,
      }));
      catalogs.set(def.code, { items, total: items.reduce((sum, item) => sum + item.weight, 0) });
    }

    const pickProduct = (code: string, taken: Set<string>) => {
      const { items, total } = catalogs.get(code)!;
      for (let attempt = 0; attempt < 6; attempt += 1) {
        let target = random() * total;
        for (const item of items) {
          target -= item.weight;
          if (target <= 0) {
            if (!taken.has(item.product_slug)) return item.product_slug;
            break;
          }
        }
      }
      return undefined;
    };

    const now = Date.now();
    const counters = new Map<string, number>();
    let created = 0;
    let voided = 0;

    // Oldest day first, so a later receipt number is always a later date.
    for (let back = days; back >= 1; back -= 1) {
      const dayStart = new Date(now - back * DAY_MS);
      dayStart.setUTCHours(5, 0, 0, 0);
      const weekday = dayStart.getUTCDay();
      const boost = weekday === 5 || weekday === 6 ? WEEKEND_BOOST : 1;

      for (const def of plans) {
        const outlet = outlets.get(def.code)!;
        const crew = people.get(def.code)!;
        const count = Math.max(1, Math.round(def.busyness * SCALES[scale].busy * boost * (0.6 + random() * 0.8)));
        // Spread the day's sales across the trading hours, leaning to the evening.
        const times = Array.from({ length: count }, () => random() ** 0.8).sort((a, b) => a - b);

        for (const slot of times) {
          const lineCount = 1 + Math.floor(random() ** 1.5 * 4);
          const chosen = new Set<string>();
          const items = [];
          for (let i = 0; i < lineCount; i += 1) {
            const slug = pickProduct(def.code, chosen);
            if (!slug) continue;
            chosen.add(slug);
            items.push({ product_slug: slug, quantity: random() < 0.8 ? 1 : 2 + Math.floor(random() * 2) });
          }
          if (items.length === 0) continue;

          const cashier = random() < 0.7 ? crew.sellers[0] : crew.sellers[1];
          const { sale } = await salesService.create(outlet, { id: cashier }, randomUUID(), {
            payment_method: random() < 0.6 ? PAYMENT_METHOD.CASH : PAYMENT_METHOD.CARD,
            items,
          });
          created += 1;

          // 11:00 to 20:00 local-ish: 05:00 to 14:00 UTC.
          const soldAt = new Date(dayStart.getTime() + slot * 9 * 60 * 60 * 1000);
          await Sale.update({ created_at: soldAt }, { where: { outlet_id: outlet.id, receipt_no: sale.receipt_no } });

          const forOutlet = (counters.get(def.code) ?? 0) + 1;
          counters.set(def.code, forOutlet);
          if (forOutlet % def.voidEvery === 0) {
            await salesService.void(outlet, { id: crew.manager }, sale.receipt_no, {
              reason: random() < 0.5 ? 'Customer changed their mind' : 'Wrong size, sale entered again',
            });
            await Sale.update(
              { voided_at: new Date(soldAt.getTime() + 20 * 60 * 1000) },
              { where: { outlet_id: outlet.id, receipt_no: sale.receipt_no } }
            );
            voided += 1;
          }
          if (created % 500 === 0) console.log(`  ${created} sales so far...`);
        }
      }
    }

    const from = businessDay(new Date(now - days * DAY_MS));
    const to = businessDay(new Date(now));
    await reportsRepository.rebuildRange(from, to);
    console.log(`Created ${created} sales (${voided} voided) from ${from} to ${to}, and rebuilt the daily report table.`);
  } finally {
    // Whatever happened, put the shelves and the outlet statuses back.
    for (const [outletId, quantities] of originalStock) {
      for (const [productId, quantity] of quantities) {
        await sequelize.query(
          'UPDATE outlet_inventory SET quantity = :quantity WHERE outlet_id = :outletId AND product_id = :productId',
          { replacements: { quantity, outletId, productId } }
        );
      }
    }
    for (const { outlet, status } of reopened) await outlet.update({ status });
  }
};

if (require.main === module) {
  const args = parseArgs(process.argv.slice(2));
  Promise.resolve()
    .then(() =>
      seedDemoSales({
        scale: parseScale(args.scale),
        days: args.days === undefined ? undefined : Number(args.days) || undefined,
        force: args.force === true,
      })
    )
    .catch((error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exitCode = 1;
    })
    .finally(() => sequelize.close());
}

