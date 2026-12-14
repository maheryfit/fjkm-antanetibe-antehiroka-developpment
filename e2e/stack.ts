/*
 * Pile réelle et jetable : MySQL et MailPit en conteneurs, API et back office dans ce processus, landing construite puis lancée à part.
 * Playwright la démarre et l'arrête ; les conteneurs disparaissent avec le processus (Ryuk).
 */
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AddressInfo } from 'node:net';
import { fileURLToPath } from 'node:url';
import { eq } from 'drizzle-orm';
import { GenericContainer, Wait } from 'testcontainers';
import { createServer } from 'vite';
import { monitorChecks, monitorResults } from '../apps/api/src/db/schema/index.js';
import { createLogger } from '../apps/api/src/lib/logger.js';
import { createErrorRecorder } from '../apps/api/src/modules/logs/recorder.js';
import { seedReference } from '../apps/api/src/db/seed/reference.js';
import { createAdmin, publishLanguage } from '../apps/api/src/cli/commands.js';
import { seedExtras } from '../apps/api/src/db/seed/extras.js';
import { systemClock } from '../apps/api/src/lib/clock.js';
import { newId } from '../apps/api/src/lib/ids.js';
import { testConfig, validEnv } from '../apps/api/tests/helpers/config.js';
import { startFakeGa4, testServiceAccount } from '../apps/api/tests/helpers/fake-ga4.js';
import { startTestDb } from '../apps/api/tests/helpers/mysql.js';
import {
  GA4_FAKE,
  GA4_MEASUREMENT_ID,
  ADMIN_EMAIL,
  ADMIN_PORT,
  ADMIN_URL,
  API_PORT,
  HEARTBEAT_SECONDS,
  LANDING_PORT,
  LANDING_URL,
  LOCK_SECONDS,
  MAIL_PATH,
  REVALIDATIONS_PATH,
  SEEDED_ERROR,
  TRANSLATED_NOTE,
  adminPassword,
} from './env.js';

const mail = await new GenericContainer('axllent/mailpit')
  .withExposedPorts(8025, 1025)
  .withWaitStrategy(Wait.forHttp('/api/v1/info', 8025))
  .start();
const db = await startTestDb();

// Relais devant la landing : enregistre les demandes de revalidation de l'API puis les lui transmet.
const revalidations: { tags: string[]; secret: string | undefined }[] = [];
const fakeLanding = createHttpServer((req, res) => {
  if (req.method === 'GET')
    return void res.setHeader('content-type', 'application/json').end(JSON.stringify(revalidations));
  if (req.method === 'DELETE') {
    revalidations.length = 0;
    return void res.writeHead(204).end();
  }
  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    revalidations.push({ tags: (JSON.parse(body) as { tags: string[] }).tags, secret: req.headers.authorization });
    void fetch(`${LANDING_URL}/api/revalidate`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: req.headers.authorization ?? '' },
      body,
    })
      .then((answer) => res.writeHead(answer.status).end())
      .catch(() => res.writeHead(502).end());
  });
});
await new Promise<void>((resolve) => fakeLanding.listen(0, '127.0.0.1', resolve));
const landing = `http://127.0.0.1:${(fakeLanding.address() as AddressInfo).port}`;

// Faux GA4 : un vrai serveur HTTP local (jeton OAuth + rapports) ; l'API le lit comme elle lirait Google.
const keys = testServiceAccount('replaced');
const ga = await startFakeGa4(keys.publicKey);
const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Indian/Antananarivo' })
  .format(new Date())
  .replaceAll('-', '');
ga.serve(['date'], [[[today], GA4_FAKE.visitors]]);
ga.serve(['date', 'countryId'], [[[today, GA4_FAKE.country], GA4_FAKE.visitors]]);
ga.serve(
  ['date', 'pagePath'],
  [
    [[today, '/mg'], 5],
    [[today, '/fr/olona'], 2],
  ],
);
ga.serve(['date', 'customEvent:button_name'], [[[today, 'directions'], GA4_FAKE.clicks]]);
// Durées d'engagement : au total, puis par page avec ses utilisateurs actifs ('/mg' devient '/', '/fr/olona' devient '/olona').
ga.serve(['date'], [[[today], GA4_FAKE.engagementSeconds]], 'userEngagementDuration');
ga.serve(
  ['date', 'pagePath'],
  [
    [[today, '/mg'], 150],
    [[today, '/fr/olona'], 40],
  ],
  'userEngagementDuration',
);
ga.serve(
  ['date', 'pagePath'],
  [
    [[today, '/mg'], 3],
    [[today, '/fr/olona'], 2],
  ],
  'activeUsers',
);

const env: Record<string, string> = {
  ...validEnv,
  GA4_PROPERTY_ID: '123456789',
  GA4_SERVICE_ACCOUNT_JSON_B64: Buffer.from(JSON.stringify({ ...keys.account, token_uri: `${ga.url}/token` })).toString(
    'base64',
  ),
  GA4_API_BASE_URL: ga.url,
  RATE_LIMIT_ACTIONS_MAX: '1000',
  // Les tâches planifiées récriraient les données seedées en cours de test.
  JOBS_ENABLED: 'false',
  METRICS_ENABLED: 'false',
  // Une seule cible de supervision : l'API elle-même (E12).
  MONITOR_TARGET_API_URL: `http://localhost:${API_PORT}${validEnv.API_BASE_PATH}/health/ready`,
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
  RATE_LIMIT_PUBLIC_MAX: '100000',
  LOGIN_LOCK_BASE_SECONDS: String(LOCK_SECONDS),
};
const config = testConfig(env);
await seedReference(db.db, config);
const deps = { config, db: db.db, ids: newId, clock: systemClock };
await createAdmin(deps, { email: ADMIN_EMAIL, name: 'Mpitantana', password: adminPassword() });
// Le contenu vient des migrations ; les photos du prototype s'ajoutent ici.
await seedExtras(db.db, newId, config);
await publishLanguage(deps, 'fr');
await publishLanguage(deps, 'en');
// Une seule fiche traduite : les parcours de repli et de langue s'appuient sur elle (insertion directe, test seulement).
await db.query(
  "INSERT INTO content_translations (entity_type, entity_id, locale, fields, review_status, approved_at, source_hash) SELECT 'person', id, 'fr', ?, 'approved', NOW(3), ? FROM persons WHERE slug = 'rakotomanga-i-1886-1964'",
  [JSON.stringify({ roleLabel: 'Grand-père · maçon', note: TRANSLATED_NOTE }), 'a'.repeat(64)],
);

// Historique de supervision : 999 mesures réussies et un échec, soit 99,9 % de disponibilité (E12).
const [check] = await db.db.select({ id: monitorChecks.id }).from(monitorChecks).where(eq(monitorChecks.key, 'api'));
if (!check) throw new Error('vérification « api » absente du seed');
const hoursAgo = (hours: number) => new Date(Date.now() - hours * 3_600_000);
await db.db.insert(monitorResults).values(
  Array.from({ length: 1000 }, (_, index) => ({
    checkId: check.id,
    ts: hoursAgo(48 + index / 60),
    status: index === 0 ? ('down' as const) : ('ok' as const),
    responseMs: index === 0 ? null : 40,
  })),
);
// Une erreur passée par le même enregistreur que celles de l'API (E14).
await createErrorRecorder({ db: db.db, clock: systemClock, logger: createLogger(config) })({
  status: 500,
  path: `${env.API_BASE_PATH}/e2e`,
  error: new Error(SEEDED_ERROR),
});

Object.assign(process.env, env);
await import('../apps/api/src/server.js');

// Landing en production : construite avec les adresses de la pile (les variables publiques sont figées au build).
const web = fileURLToPath(new URL('../apps/web', import.meta.url));
const next = fileURLToPath(new URL('../node_modules/next/dist/bin/next', import.meta.url));
const webEnv = {
  ...process.env,
  NODE_ENV: 'production' as const,
  NEXT_TELEMETRY_DISABLED: '1',
  API_INTERNAL_URL: `http://localhost:${API_PORT}${env.API_BASE_PATH}`,
  REVALIDATE_SECRET: env.REVALIDATE_SECRET,
  NEXT_PUBLIC_SITE_URL: LANDING_URL,
  // Les photos viennent du serveur du back office : la politique de contenu doit le permettre.
  NEXT_PUBLIC_API_MEDIA_HOST: new URL(ADMIN_URL).host,
  NEXT_PUBLIC_DEFAULT_LOCALE: env.DEFAULT_LOCALE,
  NEXT_PUBLIC_GA4_MEASUREMENT_ID: GA4_MEASUREMENT_ID,
  // Long : un changement visible vient du webhook, pas de l'expiration.
  ISR_REVALIDATE_SECONDS: '3600',
  LANGUAGES_REVALIDATE_SECONDS: '5',
};
// Dossier de build neuf : le cache de lecture d'un lancement précédent contient les photos d'une autre base.
rmSync(join(web, '.next'), { recursive: true, force: true });
await new Promise<void>((resolve, reject) => {
  const build = spawn(process.execPath, [next, 'build'], {
    cwd: web,
    env: webEnv,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  build.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`build de la landing : code ${code}`))));
});
const server = spawn(process.execPath, [next, 'start', '-p', String(LANDING_PORT)], {
  cwd: web,
  env: webEnv,
  stdio: ['ignore', 'ignore', 'inherit'],
});
process.on('exit', () => server.kill());
for (let attempt = 0; ; attempt += 1) {
  const up = await fetch(`${LANDING_URL}/robots.txt`).then(
    (answer) => answer.ok,
    () => false,
  );
  if (up) break;
  if (attempt > 120) throw new Error('la landing ne répond pas');
  await new Promise((resolve) => setTimeout(resolve, 500));
}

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
