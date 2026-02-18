export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class InsufficientBalanceError extends AppError {
  constructor(walletId, requested, available) {
    super(
      `Insufficient balance in wallet ${walletId}: requested ${requested}, available ${available}`,
      400,
      'INSUFFICIENT_BALANCE'
    );
    this.walletId = walletId;
    this.requested = requested;
    this.available = available;
  }
}

export class WalletNotFoundError extends AppError {
  constructor(identifier) {
    super(`Wallet not found: ${identifier}`, 404, 'WALLET_NOT_FOUND');
  }
}

export class UserNotFoundError extends AppError {
  constructor(userId) {
    super(`User not found: ${userId}`, 404, 'USER_NOT_FOUND');
  }
}

export class DuplicateTransactionError extends AppError {
  constructor(idempotencyKey) {
    super(
      `Transaction with idempotency key "${idempotencyKey}" already processed`,
      409,
      'DUPLICATE_TRANSACTION'
    );
  }
}

export class ValidationError extends AppError {
  constructor(message) {
    super(message, 400, 'VALIDATION_ERROR');
  }
}
