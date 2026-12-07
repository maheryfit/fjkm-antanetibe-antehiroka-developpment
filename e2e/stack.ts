/*
 * Pile réelle et jetable : MySQL et MailPit en conteneurs, API et back office dans ce processus.
 * Playwright la démarre et l'arrête ; les conteneurs disparaissent avec le processus (Ryuk).
 */
import { mkdtempSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { GenericContainer, Wait } from 'testcontainers';
import { createServer } from 'vite';
import { seedReference } from '../apps/api/src/db/seed/reference.js';
import { createAdmin } from '../apps/api/src/cli/commands.js';
import { systemClock } from '../apps/api/src/lib/clock.js';
import { newId } from '../apps/api/src/lib/ids.js';
import { testConfig, validEnv } from '../apps/api/tests/helpers/config.js';
import { startTestDb } from '../apps/api/tests/helpers/mysql.js';
import { ADMIN_EMAIL, ADMIN_PORT, ADMIN_URL, API_PORT, HEARTBEAT_SECONDS, LOCK_SECONDS, MAIL_PATH, REVALIDATIONS_PATH, adminPassword } from './env.js';

const mail = await new GenericContainer('axllent/mailpit')
  .withExposedPorts(8025, 1025)
  .withWaitStrategy(Wait.forHttp('/api/v1/info', 8025))
  .start();
const db = await startTestDb();

// Landing factice : enregistre les demandes de revalidation de l'API.
const revalidations: { tags: string[]; secret: string | undefined }[] = [];
const fakeLanding = createHttpServer((req, res) => {
  if (req.method === 'GET') return void res.setHeader('content-type', 'application/json').end(JSON.stringify(revalidations));
  if (req.method === 'DELETE') {
    revalidations.length = 0;
    return void res.writeHead(204).end();
  }
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    revalidations.push({ tags: (JSON.parse(body) as { tags: string[] }).tags, secret: req.headers['x-revalidate-secret'] as string | undefined });
    res.end('ok');
  });
});
await new Promise<void>((resolve) => fakeLanding.listen(0, '127.0.0.1', resolve));
const landing = `http://127.0.0.1:${(fakeLanding.address() as AddressInfo).port}`;

const env: Record<string, string> = {
  ...validEnv,
  API_PORT: String(API_PORT),
  ADMIN_PUBLIC_URL: ADMIN_URL,
  ALLOWED_ORIGINS: ADMIN_URL,
  DB_HOST: db.config.host,
  DB_PORT: String(db.config.port),
  DB_NAME: db.config.name,
  DB_USER: db.config.user,
  DB_PASSWORD: db.config.password,
  DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true',
  SMTP_HOST: mail.getHost(),
  SMTP_PORT: String(mail.getMappedPort(1025)),
  LOG_LEVEL: 'warn',
  REVALIDATE_URL: `${landing}/revalidate`,
  // Photos dans un dossier jetable, servies par le même serveur que le back office : le navigateur les affiche.
  STORAGE_LOCAL_DIR: mkdtempSync(join(tmpdir(), 'fjkm-e2e-media-')),
  STORAGE_PUBLIC_BASE_URL: `${ADMIN_URL}/api/v1/public/media`,
  // Toute la suite partage une adresse : la limite par adresse est testée à part (intégration).
  RATE_LIMIT_AUTH_MAX: '1000',
  RATE_LIMIT_PRIVATE_MAX: '5000',
  LOGIN_LOCK_BASE_SECONDS: String(LOCK_SECONDS),
};
const config = testConfig(env);
await seedReference(db.db, config, newId);
await createAdmin({ config, db: db.db, ids: newId, clock: systemClock }, { email: ADMIN_EMAIL, name: 'Mpitantana', password: adminPassword() });

Object.assign(process.env, env);
await import('../apps/api/src/server.js');

Object.assign(process.env, {
  ADMIN_PORT: String(ADMIN_PORT),
  DEV_API_PROXY_TARGET: `http://localhost:${API_PORT}`,
  VITE_API_BASE_PATH: env.API_BASE_PATH,
  VITE_DEFAULT_LOCALE: env.DEFAULT_LOCALE,
  VITE_AUTH_CHANNEL_NAME: 'fjkm-e2e',
  VITE_AUTH_HEARTBEAT_SECONDS: String(HEARTBEAT_SECONDS),
});
const admin = fileURLToPath(new URL('../apps/admin', import.meta.url));
process.chdir(admin);
const mailTarget = `http://${mail.getHost()}:${mail.getMappedPort(8025)}`;
const vite = await createServer({
  root: admin,
  server: {
    proxy: {
      [MAIL_PATH]: { target: mailTarget, rewrite: (path) => path.slice(MAIL_PATH.length) },
      [REVALIDATIONS_PATH]: { target: landing, rewrite: () => '/' },
    },
  },
});
await vite.listen();
