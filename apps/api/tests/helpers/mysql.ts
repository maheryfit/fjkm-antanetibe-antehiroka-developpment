import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { MySqlContainer } from '@testcontainers/mysql';
import type { RowDataPacket } from 'mysql2';
import mysql from 'mysql2/promise';
import { connectionOptions, createDb } from '../../src/db/client.js';
import { runMigrations } from '../../src/db/migrate.js';
import { testConfig, testDbImage } from './config.js';

/** MySQL jetable, migré, avec un accès SQL direct pour vérifier les contraintes. */
export async function startTestDb() {
  const container = await new MySqlContainer(testDbImage)
    .withDatabase('fjkm_test')
    .withUsername('fjkm_test')
    .withUserPassword(randomUUID())
    .withRootPassword(randomUUID())
    .withCommand(['--character-set-server=utf8mb4', '--collation-server=utf8mb4_0900_ai_ci', '--default-time-zone=+00:00'])
    .start();
  const config = testConfig({
    DB_HOST: container.getHost(),
    DB_PORT: String(container.getPort()),
    DB_NAME: container.getDatabase(),
    DB_USER: container.getUsername(),
    DB_PASSWORD: container.getUserPassword(),
    DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true',
  }).db;
  await runMigrations(config);
  const handle = createDb(config);
  const raw = await mysql.createConnection({ ...connectionOptions(config), dateStrings: true });

  const query = async (statement: string, params: unknown[] = []): Promise<RowDataPacket[]> => {
    const [result] = await raw.query<RowDataPacket[]>(statement, params);
    return result;
  };

  return {
    config,
    db: handle.db,
    ping: handle.ping,
    query,
    /** Vide toutes les tables du conteneur jetable entre deux tests. */
    async reset() {
      const tables = await query(
        "SELECT table_name AS name FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name <> '__drizzle_migrations'",
      );
      await query('SET FOREIGN_KEY_CHECKS = 0');
      for (const { name } of tables) await query(`TRUNCATE TABLE \`${name}\``);
      await query('SET FOREIGN_KEY_CHECKS = 1');
    },
    /** Fige le conteneur jetable (réseau muet), puis le relance. */
    pause: () => void execFileSync('docker', ['pause', container.getId()]),
    unpause: () => void execFileSync('docker', ['unpause', container.getId()]),
    /** Arrête le serveur MySQL en gardant le client ouvert (panne simulée). */
    async crash() {
      raw.destroy();
      await container.stop();
    },
    async stop() {
      raw.destroy();
      await handle.close().catch(() => {});
      await container.stop().catch(() => {});
    },
  };
}

export type TestDb = Awaited<ReturnType<typeof startTestDb>>;
