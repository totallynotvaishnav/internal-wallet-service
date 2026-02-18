import config from '../config/index.js';


class IdempotencyRepository {
  
  async find(client, key) {
    const { rows } = await client.query(
      'SELECT * FROM idempotency_keys WHERE key = $1 AND expires_at > NOW()',
      [key]
    );
    return rows[0] || null;
  }

 
  async create(client, { key, statusCode, responseBody }) {
    const ttlHours = config.idempotency.ttlHours;
    const { rows } = await client.query(
      `INSERT INTO idempotency_keys (key, status_code, response_body, expires_at)
       VALUES ($1, $2, $3, NOW() + $4 * INTERVAL '1 hour')
       ON CONFLICT (key) DO NOTHING
       RETURNING *`,
      [key, statusCode, JSON.stringify(responseBody), ttlHours]
    );
    return rows[0] || null;
  }


  async deleteExpired(client) {
    const { rowCount } = await client.query(
      'DELETE FROM idempotency_keys WHERE expires_at <= NOW()'
    );
    return rowCount;
  }
}

export default new IdempotencyRepository();
