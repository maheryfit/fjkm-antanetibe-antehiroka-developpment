import { eq } from 'drizzle-orm';
import request, { type Response } from 'supertest';
import { roles, users } from '../../src/db/schema/index.js';
import { mount } from '../../src/http/mount.js';
import { insertedId } from '../../src/db/client.js';
import { newId } from '../../src/lib/ids.js';
import { createLogger } from '../../src/lib/logger.js';
import { createPermissionCache } from '../../src/middleware/authorize.js';
import { hashPassword } from '../../src/modules/auth/passwords.js';
import { createModules } from '../../src/modules/index.js';
import { testApp } from './app.js';
import { testConfig, validEnv } from './config.js';
import { memoryMailer } from './mailer.js';
import type { TestDb } from './mysql.js';

export const ORIGIN = validEnv.ALLOWED_ORIGINS ?? '';
export const START = new Date('2026-12-03T10:00:00.000Z');
export const PASSWORD = 'vorona manidina ambony tendrombohitra';

/** API réelle avec une horloge que le test avance. */
export function apiServer(t: TestDb, env: Record<string, string> = {}) {
  const all = { RATE_LIMIT_AUTH_MAX: '1000', ...env };
  const config = testConfig(all);
  const time = { now: START };
  const clock = () => time.now;
  const permissions = createPermissionCache(t.db);
  const logs: string[] = [];
  const logger = createLogger(testConfig({ ...all, LOG_LEVEL: 'info' }), { write: (line: string) => void logs.push(line) });
  const mailer = memoryMailer();
  // Revalidation factice : « fail » lève, « hang » ne répond jamais ; le service ne doit en souffrir ni en erreur ni en délai.
  const revalidations = { calls: [] as string[][], mode: 'ok' as 'ok' | 'fail' | 'hang' };
  const revalidator = {
    async revalidate(tags: string[]) {
      revalidations.calls.push(tags);
      if (revalidations.mode === 'fail') throw new Error('revalidation en panne');
      if (revalidations.mode === 'hang') await new Promise(() => {});
    },
  };
  const definitions = createModules({ config, db: t.db, clock, ids: newId, logger, mailer, revalidator, permissions });
  const { app } = testApp({ env: all, routes: (router) => mount(router, definitions, { config, db: t.db, clock, permissions }) });
  const url = (path: string) => `/api/v1${path}`;
  return {
    app,
    config,
    definitions,
    mailer,
    revalidations,
    logs,
    advance: (seconds: number) => void (time.now = new Date(time.now.getTime() + seconds * 1000)),
    post: (path: string, body: object = {}) => request(app).post(url(path)).set('Origin', ORIGIN).send(body),
    get: (path: string) => request(app).get(url(path)),
  };
}
export type ApiServer = ReturnType<typeof apiServer>;

export async function createUser(
  t: TestDb,
  api: ApiServer,
  { role = 'viewer', user = {} }: { role?: string; user?: Partial<typeof users.$inferInsert> } = {},
) {
  const [found] = await t.db.select({ id: roles.id }).from(roles).where(eq(roles.key, role));
  if (!found) throw new Error(`rôle absent : ${role}`);
  const email = `${newId().toLowerCase()}@example.test`;
  const result = await t.db.insert(users).values({ name: 'Rasoa', email, roleId: found.id, passwordHash: await hashPassword(api.config, PASSWORD), ...user });
  return { id: insertedId(result), email, roleId: found.id };
}

export const setCookies = (res: Response): string[] => (res.headers['set-cookie'] as unknown as string[] | undefined) ?? [];
/** « nom=valeur » du cookie posé par la réponse. */
export const cookieOf = (res: Response, name: string): string =>
  setCookies(res).find((cookie) => cookie.startsWith(`${name}=`))?.split(';')[0] ?? '';

export async function login(api: ApiServer, email: string, remember = false) {
  const res = await api.post('/auth/login', { email, password: PASSWORD, remember });
  if (res.status !== 200) throw new Error(`connexion refusée : ${res.status} ${JSON.stringify(res.body)}`);
  const access = cookieOf(res, api.config.auth.cookie.accessName);
  const refresh = cookieOf(res, api.config.auth.cookie.refreshName);
  return {
    res,
    access,
    refresh,
    csrf: String(res.body.data.csrfToken),
    sessionId: String(res.body.data.session.id),
    cookies: `${access}; ${refresh}`,
  };
}
