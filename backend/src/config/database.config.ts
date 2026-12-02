import { Sequelize } from 'sequelize';
import { ENV_CONFIG } from './env.config';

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
