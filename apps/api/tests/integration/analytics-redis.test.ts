import { createClient } from 'redis';
import { GenericContainer, Wait, type StartedTestContainer } from 'testcontainers';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createLogger } from '../../src/lib/logger.js';
import { connectRedis } from '../../src/lib/redis.js';
import { createAnalyticsCache, type AnalyticsCache } from '../../src/modules/analytics/cache.js';
import { createAnalyticsService } from '../../src/modules/analytics/service.js';
import { testConfig, testRedisImage } from '../helpers/config.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

const REDIS_PORT = 6379;
const MONTH = '2026-12';
const NOW = new Date('2026-12-15T12:00:00Z');

let t: TestDb;
let redis: StartedTestContainer;
let url: string;
let logs: string[];
let opened: AnalyticsCache[];

const config = () => testConfig({ REDIS_URL: url, REDIS_KEY_PREFIX: 'test', REDIS_CONNECT_TIMEOUT_MS: '300' });
const logger = () => createLogger(testConfig({ LOG_LEVEL: 'info' }), { write: (line: string) => void logs.push(line) });
/** Une « instance » de l'API : son propre cache, branché sur le même Redis et la même base. */
const instance = () => {
  const settings = config();
  const cache = createAnalyticsCache({ config: settings, clock: () => NOW, logger: logger(), connect: connectRedis });
  opened.push(cache);
  return { cache, service: createAnalyticsService({ config: settings, db: t.db, clock: () => NOW, logger: logger(), cache }) };
};
const visitors = async (service: ReturnType<typeof instance>['service']) => (await service.overview(MONTH)).visitors.value;
const addVisitors = (date: string, value: number) =>
  t.query("INSERT INTO analytics_metrics (metric, metric_date, dimension_key, value, synced_at) VALUES ('visitors', ?, '', ?, NOW(3))", [date, value]);
/** Accès direct à Redis, pour vérifier ce qui y est réellement écrit. */
const open = async () => {
  const client = createClient({ url });
  await client.connect();
  return client;
};
async function inspect<T>(use: (client: Awaited<ReturnType<typeof open>>) => Promise<T>): Promise<T> {
  const client = await open();
  try {
    return await use(client);
  } finally {
    await client.quit();
  }
}

beforeAll(async () => {
  t = await startTestDb();
  redis = await new GenericContainer(testRedisImage)
    .withExposedPorts(REDIS_PORT)
    .withWaitStrategy(Wait.forLogMessage('Ready to accept connections'))
    .start();
  url = `redis://${redis.getHost()}:${redis.getMappedPort(REDIS_PORT)}`;
});
afterAll(async () => {
  await redis?.stop().catch(() => undefined);
  await t?.stop();
});
beforeEach(async () => {
  await t.reset();
  await inspect((client) => client.flushAll());
  logs = [];
  opened = [];
});
afterEach(async () => {
  await Promise.all(opened.map((cache) => cache.close()));
});

describe('cache Redis des chiffres du tableau de bord', () => {
  it('lit MySQL au premier appel, puis sert Redis (MySQL n’est plus interrogé)', async () => {
    const { service } = instance();
    await addVisitors('2026-12-01', 40);
    expect(await visitors(service)).toBe(40);
    await addVisitors('2026-12-02', 60);
    expect(await visitors(service)).toBe(40);
  });

  it('écrit une entrée qui expire après la durée configurée, sans rien de personnel', async () => {
    const { service } = instance();
    await addVisitors('2026-12-01', 40);
    await visitors(service);
    const { keys, ttl, raw } = await inspect(async (client) => {
      const found = await client.keys('test:analytics:*:overview:*');
      const key = found[0] ?? '';
      return { keys: found, ttl: await client.ttl(key), raw: (await client.get(key)) ?? '' };
    });
    expect(keys).toHaveLength(1);
    expect(ttl).toBeGreaterThan(config().analytics.cacheSeconds - 10);
    expect(ttl).toBeLessThanOrEqual(config().analytics.cacheSeconds);
    expect(JSON.parse(raw)).toMatchObject({ visitors: { value: 40 } });
  });

  it('est partagé : une autre instance lit ce que la première a mis, sans toucher MySQL', async () => {
    const first = instance();
    const second = instance();
    await addVisitors('2026-12-01', 40);
    await visitors(first.service);
    await addVisitors('2026-12-02', 60);
    expect(await visitors(second.service)).toBe(40);
  });

  it('invalider depuis une instance vide le cache de toutes (la tâche de nuit tourne ailleurs)', async () => {
    const api = instance();
    const nightly = instance();
    await addVisitors('2026-12-01', 40);
    expect(await visitors(api.service)).toBe(40);
    await addVisitors('2026-12-02', 60);
    await nightly.cache.invalidate();
    expect(await visitors(api.service)).toBe(100);
  });

  it('après une synchronisation, réchauffe le mois courant : la lecture suivante n’interroge pas MySQL', async () => {
    const { service } = instance();
    await addVisitors('2026-12-01', 40);
    await service.afterSync();
    await t.query('UPDATE analytics_metrics SET value = value + 1000');
    expect(await visitors(service)).toBe(40);
  });

  it('la toute première commande attend la connexion au lieu d’être perdue (démarrage lent)', async () => {
    const { cache } = instance();
    await cache.invalidate(); // aussitôt après la création : la connexion n'est pas encore prête
    const version = await inspect((client) => client.get('test:analytics:version'));
    expect(version).toBe('1');
    expect(logs.join('')).not.toContain('Redis indisponible');
  });

  it('Redis arrêté : les chiffres viennent de MySQL, sans erreur, panne signalée une fois, jamais l’URL', async () => {
    const { service } = instance();
    await addVisitors('2026-12-01', 40);
    expect(await visitors(service)).toBe(40);
    await redis.stop();
    await addVisitors('2026-12-02', 60);
    expect(await visitors(service)).toBe(100);
    expect(await visitors(service)).toBe(100);
    expect(logs.filter((line) => line.includes('Redis indisponible')).length).toBeLessThanOrEqual(1);
    expect(logs.join('')).not.toContain('redis://');
  });
});
