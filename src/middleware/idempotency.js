import idempotencyRepository from '../repositories/idempotencyRepository.js';
import pool from '../config/db.js';
import logger from '../utils/logger.js';

function idempotency(req, res, next) {
  const key = req.headers['idempotency-key'];

  // No idempotency key provided — continue normally
  if (!key) {
    return next();
  }

  (async () => {
    const client = await pool.connect();
    try {
      const existing = await idempotencyRepository.find(client, key);

      if (existing) {
        logger.info('Idempotency key hit — returning cached response', { key });
        return res.status(existing.status_code).json(existing.response_body);
      }

      // Intercept res.json to capture the outgoing response
      const originalJson = res.json.bind(res);
      res.json = async function (body) {
        // Store the idempotency record (fire-and-forget, non-blocking)
        const storeClient = await pool.connect();
        try {
          await idempotencyRepository.create(storeClient, {
            key,
            statusCode: res.statusCode,
            responseBody: body,
          });
        } catch (storeErr) {
          logger.warn('Failed to store idempotency key', {
            key,
            error: storeErr.message,
          });
        } finally {
          storeClient.release();
        }

        return originalJson(body);
      };

      next();
    } catch (err) {
      next(err);
    } finally {
      client.release();
    }
  })();
}

export default idempotency;
