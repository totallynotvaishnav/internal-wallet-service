import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const { Pool } = pg;
const __dirname = dirname(fileURLToPath(import.meta.url));

async function migrate() {
  const pool = new Pool({
    connectionString: config.database.connectionString,
  });

  try {
    const migrationsDir = join(__dirname, '..', 'migrations');
    const migrationFile = '001_init.sql';
    const filePath = join(migrationsDir, migrationFile);
    const sql = readFileSync(filePath, 'utf-8');

    logger.info(`Running migration: ${migrationFile}`);
    await pool.query(sql);
    logger.info(`  ✓ ${migrationFile} applied`);

    logger.info('\nAll migrations applied successfully.');
  } catch (err) {
    logger.error('Migration failed', { error: err.message });
    process.exit(1);
  } finally {
    await pool.end();
  }
}

migrate();
