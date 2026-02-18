import { WalletNotFoundError } from '../errors/index.js';

class WalletRepository {
 
  async lockWallets(client, walletIds) {
    const uniqueSorted = [...new Set(walletIds)].sort((a, b) => a - b);
    const { rows } = await client.query(
      'SELECT * FROM wallets WHERE id = ANY($1) ORDER BY id FOR UPDATE',
      [uniqueSorted]
    );
    if (rows.length !== uniqueSorted.length) {
      const foundIds = new Set(rows.map((r) => r.id));
      const missing = uniqueSorted.find((id) => !foundIds.has(id));
      throw new WalletNotFoundError(missing);
    }
    return rows;
  }

  async findById(client, walletId) {
    const { rows } = await client.query(
      'SELECT * FROM wallets WHERE id = $1',
      [walletId]
    );
    if (rows.length === 0) {
      throw new WalletNotFoundError(walletId);
    }
    return rows[0];
  }

  async findByUserId(client, userId) {
    const { rows } = await client.query(
      `SELECT w.*, at.code AS asset_code, at.name AS asset_name
       FROM wallets w
       JOIN asset_types at ON at.id = w.asset_type_id
       WHERE w.owner_id = $1 AND w.owner_type = 'USER'
       ORDER BY w.id`,
      [userId]
    );
    return rows;
  }

  async findSystemWallet(client, assetTypeId) {
    const { rows } = await client.query(
      `SELECT * FROM wallets
       WHERE owner_type = 'SYSTEM' AND asset_type_id = $1
       LIMIT 1`,
      [assetTypeId]
    );
    if (rows.length === 0) {
      throw new WalletNotFoundError(`system wallet for asset_type_id=${assetTypeId}`);
    }
    return rows[0];
  }

  async updateBalance(client, walletId, newBalance) {
    const { rows } = await client.query(
      'UPDATE wallets SET balance = $1 WHERE id = $2 RETURNING *',
      [newBalance, walletId]
    );
    return rows[0];
  }
}

export default new WalletRepository();
