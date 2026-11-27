import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

let pool = null;

/**
 * Creates or retrieves the MySQL connection pool.
 */
export function getDbPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: env.DB.HOST,
      port: env.DB.PORT,
      user: env.DB.USER,
      password: env.DB.PASSWORD,
      database: env.DB.NAME,
      waitForConnections: true,
      connectionLimit: env.DB.CONNECTION_LIMIT,
      queueLimit: 0,
      enableKeepAlive: true,
      keepAliveInitialDelay: 0,
    });
  }
  return pool;
}

/**
 * Checks MySQL connection and returns detailed status object.
 */
export async function checkDbConnection() {
  try {
    const currentPool = getDbPool();
    const connection = await currentPool.getConnection();
    try {
      const [rows] = await connection.query('SELECT 1 AS connected, VERSION() AS version');
      return {
        status: 'connected',
        database: env.DB.NAME,
        host: env.DB.HOST,
        port: env.DB.PORT,
        mysqlVersion: rows[0]?.version || '8.0',
      };
    } finally {
      connection.release();
    }
  } catch (error) {
    return {
      status: 'disconnected',
      database: env.DB.NAME,
      host: env.DB.HOST,
      port: env.DB.PORT,
      error: error.message,
      code: error.code || 'UNKNOWN_ERROR',
    };
  }
}

export default {
  getDbPool,
  checkDbConnection,
};

