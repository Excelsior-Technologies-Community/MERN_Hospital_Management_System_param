import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsDir = path.resolve(__dirname, '../../../../database/migrations');

/**
 * Migration Runner for Hospital Management System
 * Executes migrations sequentially and records them in _migrations table.
 */
async function runMigrations() {
  console.log('====================================================');
  console.log('[HMS Migration Runner] Starting MySQL Migration Process...');
  console.log(`[HMS Migration Runner] Target Database: ${env.DB.NAME}`);
  console.log(`[HMS Migration Runner] Target Host: ${env.DB.HOST}:${env.DB.PORT}`);
  console.log('====================================================');

  let connection = null;

  try {
    // 1. Initial connection (without DB selected) to ensure DB exists
    connection = await mysql.createConnection({
      host: env.DB.HOST,
      port: env.DB.PORT,
      user: env.DB.USER,
      password: env.DB.PASSWORD,
      multipleStatements: true,
    });

    console.log(`Creating database "${env.DB.NAME}" if it does not exist...`);
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${env.DB.NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`
    );

    await connection.changeUser({ database: env.DB.NAME });
    console.log(`Connected to database "${env.DB.NAME}".`);

    // 2. Ensure migrations tracking table exists
    await connection.query(`
      CREATE TABLE IF NOT EXISTS _migrations (
        id INT AUTO_INCREMENT PRIMARY KEY,
        migration_name VARCHAR(255) NOT NULL,
        batch INT NOT NULL,
        executed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT uq_migration_name UNIQUE (migration_name)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
    `);

    // 3. Fetch already executed migrations
    const [executedRows] = await connection.query('SELECT migration_name FROM _migrations');
    const executedMigrations = new Set(executedRows.map(r => r.migration_name));

    // Determine current batch number
    const [batchRows] = await connection.query('SELECT MAX(batch) as max_batch FROM _migrations');
    const nextBatch = (batchRows[0]?.max_batch || 0) + 1;

    // 4. Read all migration files from database/migrations
    const allFiles = fs.readdirSync(migrationsDir)
      .filter(f => f.endsWith('.sql'))
      .sort();

    const pendingMigrations = allFiles.filter(f => !executedMigrations.has(f));

    if (pendingMigrations.length === 0) {
      console.log('No pending migrations found. All migrations are already up to date.');
      return;
    }

    console.log(`Found ${pendingMigrations.length} pending migration(s) to execute in Batch #${nextBatch}:`);
    for (const file of pendingMigrations) {
      console.log(`  -> ${file}`);
    }

    // 5. Execute each migration in order
    for (const file of pendingMigrations) {
      const filePath = path.join(migrationsDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');

      console.log(`\nExecuting migration: ${file}...`);
      await connection.query(sql);

      await connection.query(
        'INSERT INTO _migrations (migration_name, batch) VALUES (?, ?)',
        [file, nextBatch]
      );
      console.log(`SUCCESS: Applied ${file}`);
    }

    console.log('\n====================================================');
    console.log(`[HMS Migration Runner] Successfully executed ${pendingMigrations.length} migration(s).`);
    console.log('====================================================');

  } catch (error) {
    console.error('\n[Migration Error]:', error.message);
    if (error.code === 'ER_ACCESS_DENIED_ERROR') {
      console.error('\nNOTICE: Access denied to MySQL. Please set your DB_PASSWORD in apps/backend-api/.env');
    }
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

runMigrations();

