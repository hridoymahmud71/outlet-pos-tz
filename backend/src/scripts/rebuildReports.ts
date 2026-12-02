import { sequelize } from '../config/database.config';
import { Outlet } from '../models';
import { reportsRepository } from '../modules/reports/reports.repository';
import { daysBetween, isDay, today } from '../utils/date.utils';
import { parseArgs } from './cli.utils';

/**
 * npm run reports:rebuild -- --from 2026-01-01 --to 2026-01-31 [--outlet gulshan]
 * Rebuilds the daily sales summary from the sales table. Safe to run any time: it
 * replaces the range, so the result never depends on what was there before.
 */
const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const from = String(args.from ?? '');
  const to = String(args.to ?? today());
  if (!isDay(from) || !isDay(to) || from > to) {
    throw new Error(
      'Usage: reports:rebuild -- --from YYYY-MM-DD [--to YYYY-MM-DD] [--outlet slug]'
    );
  }
  let outletId: number | undefined;
  if (typeof args.outlet === 'string') {
    const outlet = await Outlet.findOne({ where: { slug: args.outlet } });
    if (!outlet) throw new Error(`Unknown outlet: ${args.outlet}`);
    outletId = outlet.id;
  }
  await reportsRepository.rebuildRange(from, to, outletId);
  console.log(
    `Rebuilt the daily sales summary for ${daysBetween(from, to)} day(s)` +
      (outletId ? ` of outlet ${args.outlet}` : ' of every outlet')
  );
};

main()
  .catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
