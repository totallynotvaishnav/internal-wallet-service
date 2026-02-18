import config from './config/index.js';
import pool from './config/db.js';
import logger from './utils/logger.js';
import createApp from './app.js';

const app = createApp();

const server = app.listen(config.port, () => {
  logger.info('Wallet service started', {
    port: config.port,
    env: config.nodeEnv,
  });
});

async function shutdown(signal) {
  logger.info(`Received ${signal}, shutting down gracefully...`);
  server.close(async () => {
    await pool.end();
    logger.info('Database pool closed');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
