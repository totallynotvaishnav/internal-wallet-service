import pool from '../config/db.js';
import logger from '../utils/logger.js';
import { InsufficientBalanceError, WalletNotFoundError } from '../errors/index.js';
import walletRepository from '../repositories/walletRepository.js';
import ledgerRepository from '../repositories/ledgerRepository.js';
import transactionRepository from '../repositories/transactionRepository.js';


class WalletService {
  constructor(deps = {}) {
    this.pool = deps.pool || pool;
    this.walletRepo = deps.walletRepository || walletRepository;
    this.ledgerRepo = deps.ledgerRepository || ledgerRepository;
    this.txnRepo = deps.transactionRepository || transactionRepository;
  }

   // ------------------------------------------------------------------
  // Public API
  // ------------------------------------------------------------------
 
  async topUp({ userId, assetTypeId, amount, idempotencyKey, metadata = {} }) {
    return this._executeTransfer({
      type: 'TOPUP',
      userId,
      assetTypeId,
      amount,
      direction: 'TO_USER',
      idempotencyKey,
      metadata,
    });
  }


  async bonus({ userId, assetTypeId, amount, idempotencyKey, metadata = {} }) {
    return this._executeTransfer({
      type: 'BONUS',
      userId,
      assetTypeId,
      amount,
      direction: 'TO_USER',
      idempotencyKey,
      metadata,
    });
  }

 
  async spend({ userId, assetTypeId, amount, idempotencyKey, metadata = {} }) {
    return this._executeTransfer({
      type: 'SPEND',
      userId,
      assetTypeId,
      amount,
      direction: 'FROM_USER',
      idempotencyKey,
      metadata,
    });
  }


  async getBalance(walletId) {
    const client = await this.pool.connect();
    try {
      const wallet = await this.walletRepo.findById(client, walletId);
      return {
        walletId: wallet.id,
        balance: Number(wallet.balance),
        assetTypeId: wallet.asset_type_id,
        ownerType: wallet.owner_type,
      };
    } finally {
      client.release();
    }
  }

 
  async getUserWallets(userId) {
    const client = await this.pool.connect();
    try {
      const wallets = await this.walletRepo.findByUserId(client, userId);
      return wallets.map((w) => ({
        walletId: w.id,
        balance: Number(w.balance),
        assetTypeId: w.asset_type_id,
        assetCode: w.asset_code,
        assetName: w.asset_name,
      }));
    } finally {
      client.release();
    }
  }

 
  async getHistory(walletId, { limit, offset } = {}) {
    const client = await this.pool.connect();
    try {
      await this.walletRepo.findById(client, walletId);
      return this.ledgerRepo.getHistory(client, walletId, { limit, offset });
    } finally {
      client.release();
    }
  }

  // ------------------------------------------------------------------
  // Private helpers
  // ------------------------------------------------------------------

  async _executeTransfer({ type, userId, assetTypeId, amount, direction, idempotencyKey, metadata }) {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');

      // 1. Resolve the user wallet and system wallet
      const userWallets = await this.walletRepo.findByUserId(client, userId);
      const userWallet = userWallets.find(
        (w) => w.asset_type_id === assetTypeId
      );
      if (!userWallet) {
        throw new WalletNotFoundError(`user=${userId}, asset_type_id=${assetTypeId}`);
      }

      const systemWallet = await this.walletRepo.findSystemWallet(client, assetTypeId);

     
      const debitWalletId = direction === 'FROM_USER' ? userWallet.id : systemWallet.id;
      const creditWalletId = direction === 'FROM_USER' ? systemWallet.id : userWallet.id;

      
      const lockedWallets = await this.walletRepo.lockWallets(client, [
        debitWalletId,
        creditWalletId,
      ]);

      const debitWallet = lockedWallets.find((w) => w.id === debitWalletId);
      const creditWallet = lockedWallets.find((w) => w.id === creditWalletId);

      
      if (debitWallet.owner_type === 'USER') {
        const currentBalance = Number(debitWallet.balance);
        if (currentBalance < amount) {
          throw new InsufficientBalanceError(debitWalletId, amount, currentBalance);
        }
      }

      
      const newDebitBalance = Number(debitWallet.balance) - amount;
      const newCreditBalance = Number(creditWallet.balance) + amount;

      
      const txn = await this.txnRepo.create(client, {
        type,
        idempotencyKey,
        metadata: {
          ...metadata,
          userId,
          assetTypeId,
          amount,
          direction,
        },
      });

      
      await this.ledgerRepo.create(client, {
        transactionId: txn.id,
        walletId: debitWalletId,
        entryType: 'DEBIT',
        amount,
        balanceAfter: newDebitBalance,
      });

      await this.ledgerRepo.create(client, {
        transactionId: txn.id,
        walletId: creditWalletId,
        entryType: 'CREDIT',
        amount,
        balanceAfter: newCreditBalance,
      });

        
      await this.walletRepo.updateBalance(client, debitWalletId, newDebitBalance);
      await this.walletRepo.updateBalance(client, creditWalletId, newCreditBalance);

      await client.query('COMMIT');

      logger.info(`${type} transaction completed`, {
        transactionId: txn.id,
        userId,
        amount,
        assetTypeId,
      });

      return {
        transactionId: txn.id,
        type: txn.type,
        status: txn.status,
        amount,
        debitWalletId,
        creditWalletId,
        debitBalanceAfter: newDebitBalance,
        creditBalanceAfter: newCreditBalance,
        createdAt: txn.created_at,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

export default new WalletService();
