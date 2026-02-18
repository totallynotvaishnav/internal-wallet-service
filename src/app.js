import express from 'express';
import logger from './utils/logger.js';
import transactionRoutes from './routes/transactions.js';
import walletRoutes from './routes/wallets.js';
import errorHandler from './middleware/errorHandler.js';


function createApp() {
  const app = express();

  app.use(express.json());

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      logger.info(`${req.method} ${req.originalUrl}`, {
        statusCode: res.statusCode,
        durationMs: Date.now() - start,
      });
    });
    next();
  });

  app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });
  app.use('/api/transactions', transactionRoutes);
  app.use('/api/wallets', walletRoutes);

  app.use((req, res) => {
    res.status(404).json({
      success: false,
      error: {
        code: 'NOT_FOUND',
        message: `Route ${req.method} ${req.originalUrl} not found`,
      },
    });
  });

  app.use(errorHandler);

  return app;
}

export default createApp;
