import { drizzle, type MySql2Database } from 'drizzle-orm/mysql2';
import mysql from 'mysql2/promise';
import type { Config } from '../config/env.js';
import * as schema from './schema/index.js';

export type Database = MySql2Database<typeof schema>;

/** Options communes : UTC et utf8mb4 partout. */
export const connectionOptions = (db: Config['db']) => ({
  host: db.host,
  port: db.port,
  database: db.name,
  user: db.user,
  password: db.password,
  connectTimeout: db.connectTimeoutMs,
  timezone: 'Z',
  charset: 'utf8mb4',
  ...(db.ssl && { ssl: {} }),
  // Refusé par la configuration hors local et test (MySQL sans TLS sur la boucle locale).
  ...(db.allowPublicKeyRetrieval && { allowPublicKeyRetrieval: true }),
});

export function createDb(config: Config['db']) {
  const pool = mysql.createPool({ ...connectionOptions(config), connectionLimit: config.poolMax });
  pool.on('connection', (connection) => connection.query("SET time_zone = '+00:00'"));
  const db: Database = drizzle(pool, { schema, mode: 'default', logger: config.logQueries });
  return {
    db,
    ping: async (): Promise<void> => {
      await pool.query('SELECT 1');
    },
    close: (): Promise<void> => pool.end(),
  };
}
