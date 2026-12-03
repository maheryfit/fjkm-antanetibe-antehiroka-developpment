import { fileURLToPath } from 'node:url';
import { drizzle } from 'drizzle-orm/mysql2';
import { migrate } from 'drizzle-orm/mysql2/migrator';
import mysql from 'mysql2/promise';
import type { Config } from '../config/env.js';
import { connectionOptions } from './client.js';

// Même chemin depuis src/db et dist/db : les migrations SQL restent dans src.
const migrationsFolder = fileURLToPath(new URL('../../src/db/migrations', import.meta.url));

/** Applique les migrations avec le compte de migration s'il est défini, sinon le compte applicatif. */
export async function runMigrations(config: Config['db']): Promise<void> {
  const connection = await mysql.createConnection({
    ...connectionOptions(config),
    user: config.migrationUser ?? config.user,
    password: config.migrationPassword ?? config.password,
  });
  try {
    await migrate(drizzle(connection), { migrationsFolder });
  } finally {
    await connection.end();
  }
}
