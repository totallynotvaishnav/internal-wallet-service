class TransactionRepository {

  async create(client, { type, idempotencyKey = null, metadata = {} }) {
    const { rows } = await client.query(
      `INSERT INTO transactions (type, idempotency_key, metadata)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [type, idempotencyKey, JSON.stringify(metadata)]
    );
    return rows[0];
  }

  async findByIdempotencyKey(client, idempotencyKey) {
    const { rows } = await client.query(
      'SELECT * FROM transactions WHERE idempotency_key = $1',
      [idempotencyKey]
    );
    return rows[0] || null;
  }
}

export default new TransactionRepository();
