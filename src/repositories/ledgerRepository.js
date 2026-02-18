class LedgerRepository {
 
  async create(client, { transactionId, walletId, entryType, amount, balanceAfter }) {
    const { rows } = await client.query(
      `INSERT INTO ledger_entries (transaction_id, wallet_id, entry_type, amount, balance_after)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [transactionId, walletId, entryType, amount, balanceAfter]
    );
    return rows[0];
  }

  async getHistory(client, walletId, { limit = 20, offset = 0 } = {}) {
    const countResult = await client.query(
      'SELECT COUNT(*)::int AS total FROM ledger_entries WHERE wallet_id = $1',
      [walletId]
    );
    const total = countResult.rows[0].total;

    const { rows: entries } = await client.query(
      `SELECT le.*, t.type AS transaction_type, t.metadata
       FROM ledger_entries le
       JOIN transactions t ON t.id = le.transaction_id
       WHERE le.wallet_id = $1
       ORDER BY le.created_at DESC
       LIMIT $2 OFFSET $3`,
      [walletId, limit, offset]
    );

    return { entries, total };
  }
}

export default new LedgerRepository();
