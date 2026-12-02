import { promises as fs } from 'fs';
import path from 'path';
import { SequelizeStorage, Umzug } from 'umzug';
import { sequelize } from '../config/database.config';

/**
 * Raw-SQL migrations live in backend/migrations/YYYY-MM/DD/YYYY-MM-DD-NNN-name.sql
 * with an optional sibling *.down.sql. The folder sits outside src/ so the same
 * path works from src/db (tsx) and dist/db (compiled): both are two levels deep.
 * Each migration runs in its own transaction, so a failure leaves no partial schema.
 */
export const MIGRATIONS_DIR = path.resolve(__dirname, '..', '..', 'migrations');

const runSqlFile = async (filePath: string) => {
  const sql = await fs.readFile(filePath, 'utf8');
  const transaction = await sequelize.transaction();
  try {
    await sequelize.query(sql, { transaction });
    await transaction.commit();
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
};

const downPathFor = (upPath: string) => upPath.replace(/\.sql$/, '.down.sql');

export const migrator = new Umzug({
  migrations: {
    glob: ['**/*.sql', { cwd: MIGRATIONS_DIR, ignore: ['**/*.down.sql'] }],
    resolve: ({ name, path: filePath }) => {
      if (!filePath) throw new Error(`Migration ${name} has no file path`);
      return {
        name,
        up: () => runSqlFile(filePath),
        down: async () => {
          const downPath = downPathFor(filePath);
          try {
            await fs.access(downPath);
          } catch {
            throw new Error(`No down migration for ${name} (${downPath})`);
          }
          await runSqlFile(downPath);
        },
      };
    },
  },
  context: sequelize,
  storage: new SequelizeStorage({ sequelize, tableName: 'schema_migrations' }),
  logger: undefined,
});

export type Migrator = typeof migrator;
