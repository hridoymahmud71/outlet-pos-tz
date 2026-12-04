import pg from 'pg';
import { Sequelize } from 'sequelize';
import { ENV_CONFIG } from './env.config';

// BIGINT (OID 20) ids and counts come back as JS numbers instead of strings.
// Safe: our ids and receipt numbers stay far below Number.MAX_SAFE_INTEGER.
// NUMERIC money stays a string and is converted to integer cents in code.
pg.types.setTypeParser(20, (value) => Number.parseInt(value, 10));

export const sequelize = new Sequelize(
  ENV_CONFIG.DB.NAME,
  ENV_CONFIG.DB.USER,
  ENV_CONFIG.DB.PASSWORD,
  {
    host: ENV_CONFIG.DB.HOST,
    port: ENV_CONFIG.DB.PORT,
    dialect: 'postgres',
    logging: false,
    pool: { max: ENV_CONFIG.DB.POOL_MAX, min: 0, acquire: 30000, idle: 10000 },
    dialectOptions: ENV_CONFIG.DB.SSL
      ? { ssl: { require: true, rejectUnauthorized: false } }
      : {},
    define: {
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    },
  }
);

export const connectToDatabase = async (): Promise<void> => {
  await sequelize.authenticate();
};

export const isDatabaseReachable = async (): Promise<boolean> => {
  try {
    await sequelize.query('SELECT 1');
    return true;
  } catch {
    return false;
  }
};
