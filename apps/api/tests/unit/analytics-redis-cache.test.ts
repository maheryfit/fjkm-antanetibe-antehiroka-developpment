import { describe, expect, it, vi } from 'vitest';
import { createAnalyticsCache, memoryCache, redisCache, type RedisLike } from '../../src/modules/analytics/cache.js';
import { createLogger } from '../../src/lib/logger.js';
import { testConfig } from '../helpers/config.js';

/** Redis réduit à ce que le cache utilise ; `broken` simule une panne du serveur. */
function fakeRedis() {
  const store = new Map<string, { value: string; ex?: number }>();
  const state = { broken: false };
  const guard = () => {
    if (state.broken) throw new Error('connexion refusée');
  };
  const client: RedisLike = {
    get: async (key) => (guard(), store.get(key)?.value ?? null),
    set: async (key, value, options) => (guard(), void store.set(key, { value, ex: options.EX })),
    incr: async (key) => {
      guard();
      const next = Number(store.get(key)?.value ?? 0) + 1;
      store.set(key, { value: String(next) });
      return next;
    },
    quit: async () => undefined,
  };
  return { client, store, state };
}

const logs: string[] = [];
const logger = createLogger(testConfig({ LOG_LEVEL: 'warn' }), { write: (line: string) => void logs.push(line) });
const cache = (redis = fakeRedis()) => ({ redis, cache: redisCache({ client: redis.client, ttlSeconds: 60, prefix: 'fjkm', logger }) });

describe('cache Redis des chiffres du tableau de bord', () => {
  it('calcule une fois, puis sert la valeur gardée avec la durée configurée', async () => {
    const { cache: c, redis } = cache();
    const compute = vi.fn(async () => ({ visitors: 12 }));
    expect(await c.remember('overview:2026-12', compute)).toEqual({ visitors: 12 });
    expect(await c.remember('overview:2026-12', compute)).toEqual({ visitors: 12 });
    expect(compute).toHaveBeenCalledTimes(1);
    expect(redis.store.get('fjkm:analytics:0:overview:2026-12')).toEqual({ value: '{"visitors":12}', ex: 60 });
  });

  it('garde séparées les lectures de mois différents', async () => {
    const { cache: c } = cache();
    expect(await c.remember('overview:2026-12', async () => 1)).toBe(1);
    expect(await c.remember('overview:2026-11', async () => 2)).toBe(2);
    expect(await c.remember('overview:2026-12', async () => 99)).toBe(1);
  });

  it('une invalidation rend les anciennes entrées introuvables, sans rien supprimer', async () => {
    const { cache: c, redis } = cache();
    await c.remember('k', async () => 'ancien');
    await c.invalidate();
    expect(await c.remember('k', async () => 'nouveau')).toBe('nouveau');
    expect(redis.store.has('fjkm:analytics:version')).toBe(true);
    expect(redis.store.has('fjkm:analytics:0:k')).toBe(true);
    expect(redis.store.has('fjkm:analytics:1:k')).toBe(true);
  });

  it('des lectures simultanées ne calculent qu’une fois', async () => {
    const { cache: c } = cache();
    const compute = vi.fn(async () => (await Promise.resolve(), 7));
    expect(await Promise.all([c.remember('k', compute), c.remember('k', compute), c.remember('k', compute)])).toEqual([7, 7, 7]);
    expect(compute).toHaveBeenCalledTimes(1);
  });

  it('ne retient pas un échec de calcul', async () => {
    const { cache: c } = cache();
    await expect(c.remember('k', async () => Promise.reject(new Error('base injoignable')))).rejects.toThrow('base injoignable');
    expect(await c.remember('k', async () => 5)).toBe(5);
  });

  it('une entrée illisible est recalculée et réécrite', async () => {
    const { cache: c, redis } = cache();
    redis.store.set('fjkm:analytics:0:k', { value: '{pas du json' });
    expect(await c.remember('k', async () => 3)).toBe(3);
    expect(redis.store.get('fjkm:analytics:0:k')?.value).toBe('3');
  });

  it('Redis en panne : lit la base sans erreur, signale la panne une seule fois', async () => {
    logs.length = 0;
    const { cache: c, redis } = cache();
    redis.state.broken = true;
    const compute = vi.fn(async () => 'depuis MySQL');
    expect(await c.remember('a', compute)).toBe('depuis MySQL');
    expect(await c.remember('b', compute)).toBe('depuis MySQL');
    await expect(c.invalidate()).resolves.toBeUndefined();
    expect(compute).toHaveBeenCalledTimes(2);
    expect(logs.filter((line) => line.includes('Redis indisponible'))).toHaveLength(1);
    // Retour de Redis : le cache sert de nouveau.
    redis.state.broken = false;
    await c.remember('a', async () => 'rangé');
    expect(await c.remember('a', compute)).toBe('rangé');
  });

  it('n’écrit que des agrégats : la clé ne contient que le préfixe, la version et la lecture', async () => {
    const { cache: c, redis } = cache();
    await c.remember('countries:2026-12', async () => [{ code: 'MG', name: 'Madagasikara', visits: 3 }]);
    expect([...redis.store.keys()].every((key) => /^fjkm:analytics:\d+:[a-z-]+:[0-9,-]+$/.test(key))).toBe(true);
  });
});

describe('cache en mémoire (sans Redis)', () => {
  const now = new Date('2026-12-09T09:00:00.000Z');
  it('expire après la durée configurée', async () => {
    let at = now.getTime();
    const c = memoryCache({ clock: () => new Date(at), ttlSeconds: 60, maxEntries: 5 });
    expect(await c.remember('k', async () => 1)).toBe(1);
    at += 59_000;
    expect(await c.remember('k', async () => 2)).toBe(1);
    at += 2_000;
    expect(await c.remember('k', async () => 3)).toBe(3);
  });
  it('s’arrête au plafond d’entrées et se vide à l’invalidation', async () => {
    const c = memoryCache({ clock: () => now, ttlSeconds: 60, maxEntries: 2 });
    for (const key of ['a', 'b', 'c']) await c.remember(key, async () => key);
    expect(await c.remember('a', async () => 'relu')).toBe('relu');
    await c.invalidate();
    expect(await c.remember('c', async () => 'vidé')).toBe('vidé');
  });
});

describe('choix du cache selon REDIS_URL', () => {
  const clock = () => new Date('2026-12-09T09:00:00.000Z');
  it('sans REDIS_URL, sert depuis la mémoire et n’ouvre aucune connexion', async () => {
    const connect = vi.fn();
    const c = createAnalyticsCache({ config: testConfig(), clock, logger, connect });
    expect(await c.remember('k', async () => 1)).toBe(1);
    expect(await c.remember('k', async () => 2)).toBe(1);
    expect(connect).not.toHaveBeenCalled();
  });
  it('avec REDIS_URL, ouvre une connexion avec l’adresse et le délai configurés, sous le préfixe configuré', async () => {
    const redis = fakeRedis();
    const connect = vi.fn(() => redis.client);
    const settings = testConfig({ REDIS_URL: 'redis://cache.test:6379', REDIS_KEY_PREFIX: 'eglise', REDIS_CONNECT_TIMEOUT_MS: '750' });
    const c = createAnalyticsCache({ config: settings, clock, logger, connect });
    await c.remember('k', async () => 1);
    expect(connect).toHaveBeenCalledWith({ url: 'redis://cache.test:6379', connectTimeoutMs: 750 }, logger);
    expect([...redis.store.keys()]).toEqual(['eglise:analytics:0:k']);
  });
});
