import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const { Pool } = pg;
const __dirname = dirname(fileURLToPath(import.meta.url));

async function seed() {
  const pool = new Pool({
    connectionString: config.database.connectionString,
  });

  try {
    const seedPath = join(__dirname, '..', '..', 'seed.sql');
    const sql = readFileSync(seedPath, 'utf-8');

    logger.info('Running seed.sql...');
    await pool.query(sql);
    logger.info('  ✓ Seed data inserted successfully.');
  } catch (err) {
    logger.error('Seeding failed', { error: err.message });
    process.exit(1);
  } finally {
    await pool.end();
  }
}

seed();
