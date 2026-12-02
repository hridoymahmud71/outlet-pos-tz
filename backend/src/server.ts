import http from 'http';
import app from './app';
import { connectToDatabase, sequelize } from './config/database.config';
import { ENV_CONFIG } from './config/env.config';

const server = http.createServer(app);

const start = async () => {
  try {
    await connectToDatabase();
    console.log(
      `Database connected: ${ENV_CONFIG.DB.NAME}@${ENV_CONFIG.DB.HOST}:${ENV_CONFIG.DB.PORT}`
    );
  } catch (error) {
    // Keep the API up so /health can report the problem.
    console.error('Database connection failed:', (error as Error).message);
  }

  server.listen(ENV_CONFIG.PORT, () => {
    console.log(
      `OutletPOS API listening on http://localhost:${ENV_CONFIG.PORT}`
    );
  });
};

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  server.close(async () => {
    await sequelize.close();
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

start();
