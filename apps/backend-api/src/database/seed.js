import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const seedersDir = path.resolve(__dirname, '../../../../database/seeders');

/**
 * Seeder Runner for Hospital Management System
 * Executes seed scripts to populate system-level masters.
 */
async function runSeeders() {
  console.log('====================================================');
  console.log('[HMS Seeder Runner] Starting Master Data Seeding Process...');
  console.log(`[HMS Seeder Runner] Target Database: ${env.DB.NAME}`);
  console.log('====================================================');

  let connection = null;

  try {
    connection = await mysql.createConnection({
      host: env.DB.HOST,
      port: env.DB.PORT,
      user: env.DB.USER,
      password: env.DB.PASSWORD,
      database: env.DB.NAME,
      multipleStatements: true,
    });

    const seederFiles = fs.readdirSync(seedersDir)
      .filter(f => f.endsWith('.sql'))
      .sort();

    for (const file of seederFiles) {
      const filePath = path.join(seedersDir, file);
      const sql = fs.readFileSync(filePath, 'utf-8');

      console.log(`Executing seeder: ${file}...`);
      await connection.query(sql);
      console.log(`SUCCESS: Executed ${file}`);
    }

    console.log('====================================================');
    console.log('[HMS Seeder Runner] Master data seeding completed.');
    console.log('====================================================');

  } catch (error) {
    console.error('\n[Seeder Error]:', error.message);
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

runSeeders();

