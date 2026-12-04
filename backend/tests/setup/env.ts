/**
 * Loaded before anything else (node --import). Points the app at a separate
 * database so tests can never touch the development data.
 */
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const devDb = process.env.DB_NAME;
const testDb = process.env.TEST_DB_NAME || `${devDb ?? 'outletpos'}_e2e`;

if (!testDb.includes('test') || testDb === devDb) {
  throw new Error(
    `Refusing to run tests against "${testDb}": the name must contain "test" and differ from DB_NAME.`
  );
}

process.env.NODE_ENV = 'test';
process.env.DB_NAME = testDb;
