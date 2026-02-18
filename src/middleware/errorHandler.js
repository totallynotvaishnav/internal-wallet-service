import logger from '../utils/logger.js';
import { AppError } from '../errors/index.js';


// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    logger.warn(err.message, { code: err.code, statusCode: err.statusCode });
    return res.status(err.statusCode).json({
      success: false,
      error: {
        code: err.code,
        message: err.message,
      },
    });
  }

  // Unique-constraint violation from PG (e.g., duplicate idempotency key in transactions)
  if (err.code === '23505') {
    logger.warn('Duplicate key violation', { detail: err.detail });
    return res.status(409).json({
      success: false,
      error: {
        code: 'DUPLICATE_ENTRY',
        message: 'A record with this key already exists.',
      },
    });
  }

  logger.error('Unhandled error', {
    message: err.message,
    stack: err.stack,
  });

  return res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
}

export default errorHandler;
