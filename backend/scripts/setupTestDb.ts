import '../tests/setup/env';
import { Client } from 'pg';
import { ENV_CONFIG } from '../src/config/env.config';
import { sequelize } from '../src/config/database.config';
import { migrator } from '../src/db/migrator';

/**
 * npm run test:setup: drops and recreates the test database, then applies every migration.
 * Safe by construction: tests/setup/env.ts refuses any name that is not clearly a test database.
 */
const main = async () => {
  const { HOST, PORT, USER, PASSWORD, NAME, SSL } = ENV_CONFIG.DB;
  const admin = new Client({
    host: HOST,
    port: PORT,
    user: USER,
    password: PASSWORD,
    database: 'postgres',
    ssl: SSL ? { rejectUnauthorized: false } : false,
  });
  await admin.connect();
  const quoted = `"${NAME.replace(/"/g, '""')}"`;
  await admin.query(`DROP DATABASE IF EXISTS ${quoted} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${quoted}`);
  await admin.end();

  const applied = await migrator.up();
  console.log(
    `Test database "${NAME}" ready (${applied.length} migrations applied)`
  );
  await sequelize.close();
};

main().catch((error) => {
  console.error(
    'Test database setup failed:',
    error instanceof Error ? error.message : error
  );
  process.exit(1);
});
