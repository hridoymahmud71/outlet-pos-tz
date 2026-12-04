import { sequelize } from '../config/database.config';
import { parseArgs } from './cli.utils';
import { parseScale, SCALES } from './demoData';
import { seedDemo } from './seedDemo';
import { seedDemoAudit } from './seedDemoAudit';
import { seedDemoSales } from './seedDemoSales';

/**
 * The whole demo in one command, in the right order: people and catalog, then sales history, then the
 * audit lines that describe all of it.
 *
 *   npm run seed:all                    medium demo; refuses if demo data already exists
 *   npm run seed:all -- --scale small   small | medium | large
 *   npm run seed:all -- --reset         wipes business data first, then seeds
 *
 * Sizes: small is quick (a few hundred sales), medium is the default (a few thousand), large takes
 * several minutes. Needs the migrations applied and DEMO_USER_PASSWORD set. Demo and development only.
 */
const main = async () => {
  const args = parseArgs(process.argv.slice(2));
  const scale = parseScale(args.scale);
  const reset = args.reset === true;
  const started = Date.now();

  console.log(`Seeding the ${scale} demo (${SCALES[scale].products} products, ${SCALES[scale].days} days of sales)...`);
  console.log('1/3 outlets, catalog, stock and people');
  await seedDemo({ scale, reset });
  console.log('2/3 sales history (the real sale code, so this takes a while)');
  // After a reset there are no sales; without one seedDemo already refused if outlets existed.
  await seedDemoSales({ scale, force: false });
  console.log('3/3 audit log');
  await seedDemoAudit({ force: false });
  console.log(`Done in ${Math.round((Date.now() - started) / 1000)}s.`);
};

main()
  .catch((error) => {
    console.error(`Seed failed: ${error instanceof Error ? error.message : error}`);
    if (process.env.SEED_DEBUG) console.error(error);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
