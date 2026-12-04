import { promises as fs } from 'fs';
import path from 'path';
import { sequelize } from '../config/database.config';
import { migrator, MIGRATIONS_DIR } from '../db/migrator';

/**
 * npm run migrate:up                     apply all pending migrations
 * npm run migrate:down                   revert the last migration
 * npm run migrate:down -- --all          revert every migration
 * npm run migrate:pending | migrate:executed
 * npm run migrate:create -- <short-name> create an empty up/down pair for today
 */
const usage = `Usage: runMigrations.ts <up|down|pending|executed|create> [--all] [name]`;

const pad = (value: number, length = 2) => String(value).padStart(length, '0');

const createMigration = async (rawName: string | undefined) => {
  const name = (rawName ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (!name) throw new Error('Give the migration a name: migrate:create -- add-x');

  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = pad(now.getMonth() + 1);
  const dd = pad(now.getDate());
  const dir = path.join(MIGRATIONS_DIR, `${yyyy}-${mm}`, dd);
  await fs.mkdir(dir, { recursive: true });

  const prefix = `${yyyy}-${mm}-${dd}-`;
  const existing = (await fs.readdir(dir)).filter(
    (file) => file.startsWith(prefix) && !file.endsWith('.down.sql')
  );
  const sequence = pad(existing.length + 1, 3);
  const base = path.join(dir, `${prefix}${sequence}-${name}`);

  await fs.writeFile(`${base}.sql`, `-- ${name}: up\n`, { flag: 'wx' });
  await fs.writeFile(`${base}.down.sql`, `-- ${name}: down\n`, { flag: 'wx' });
  console.log(`Created ${path.relative(process.cwd(), base)}.sql (+ .down.sql)`);
};

const main = async () => {
  const [command, ...rest] = process.argv.slice(2);
  const all = rest.includes('--all');

  switch (command) {
    case 'up': {
      const applied = await migrator.up();
      if (!applied.length) console.log('No pending migrations.');
      applied.forEach((m) => console.log(`up    ${m.name}`));
      break;
    }
    case 'down': {
      const reverted = await migrator.down(all ? { to: 0 } : undefined);
      if (!reverted.length) console.log('Nothing to revert.');
      reverted.forEach((m) => console.log(`down  ${m.name}`));
      break;
    }
    case 'pending': {
      const pending = await migrator.pending();
      console.log(pending.length ? pending.map((m) => m.name).join('\n') : 'None.');
      break;
    }
    case 'executed': {
      const executed = await migrator.executed();
      console.log(executed.length ? executed.map((m) => m.name).join('\n') : 'None.');
      break;
    }
    case 'create':
      await createMigration(rest.find((arg) => !arg.startsWith('--')));
      break;
    default:
      console.error(usage);
      process.exitCode = 1;
  }
};

main()
  .catch((error) => {
    console.error('Migration failed:', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(() => sequelize.close());
