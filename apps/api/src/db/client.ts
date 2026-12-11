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

/** Identifiant attribué par la base à la ligne insérée. */
export const insertedId = (result: readonly [{ insertId: number }, ...unknown[]]): string => String(result[0].insertId);

export function createDb(config: Config['db']) {
  const pool = mysql.createPool({ ...connectionOptions(config), connectionLimit: config.poolMax });
  pool.on('connection', (connection) => connection.query("SET time_zone = '+00:00'"));
  const db: Database = drizzle(pool, { schema, mode: 'default', logger: config.logQueries });
  // ponytail: une connexion détruite (sonde en échec) ne signale pas sa sortie ; le compteur ne sert qu'aux métriques.
  let taken = 0;
  pool.on('acquire', () => void (taken += 1));
  pool.on('release', () => void (taken -= 1));
  return {
    db,
    inUse: (): number => taken,
    /** Une sonde en échec détruit sa connexion : une base figée ne vide pas le pool. */
    ping: async (timeoutMs = config.connectTimeoutMs): Promise<void> => {
      const connection = await pool.getConnection();
      try {
        await connection.query({ sql: 'SELECT 1', timeout: timeoutMs });
        connection.release();
      } catch (error) {
        connection.destroy();
        throw error;
      }
    },
    close: (): Promise<void> => pool.end(),
  };
}
