import { MS_PER_SECOND } from '@fjkm/contracts';
import type { Logger } from 'pino';
import type { Config } from '../../config/env.js';
import type { Clock } from '../../lib/clock.js';

/** Cache des chiffres du tableau de bord : des agrégats, jamais de donnée personnelle. */
export interface AnalyticsCache {
  /** Valeur en cache ou, à défaut, `compute()`. Un échec de `compute` n'est pas retenu ; des lectures simultanées ne calculent qu'une fois. */
  remember<T>(key: string, compute: () => Promise<T>): Promise<T>;
  /** Oublie tout : les chiffres viennent de changer (synchronisation GA4). Ne lève jamais. */
  invalidate(): Promise<void>;
  close(): Promise<void>;
}

interface MemoryOptions {
  clock: Clock;
  ttlSeconds: number;
  maxEntries: number;
}

/** Cache du processus : sert sans Redis (développement, petit hébergement). Plafonné, car les mois et les années viennent de la requête. */
export function memoryCache({ clock, ttlSeconds, maxEntries }: MemoryOptions): AnalyticsCache {
  const entries = new Map<string, { at: number; value: Promise<unknown> }>();
  const ttlMs = ttlSeconds * MS_PER_SECOND;
  return {
    remember<T>(key: string, compute: () => Promise<T>): Promise<T> {
      const now = clock().getTime();
      const hit = entries.get(key);
      if (hit && now - hit.at < ttlMs) return hit.value as Promise<T>;
      const value = compute();
      for (const [stored, entry] of entries) if (now - entry.at >= ttlMs) entries.delete(stored);
      while (entries.size >= maxEntries) entries.delete(entries.keys().next().value as string);
      entries.set(key, { at: now, value });
      value.catch(() => {
        if (entries.get(key)?.value === value) entries.delete(key);
      });
      return value;
    },
    invalidate: async () => void entries.clear(),
    close: async () => undefined,
  };
}

/** Ce que le cache attend d'un client Redis (le paquet `redis` le satisfait) ; sert aussi à le remplacer en test. */
export interface RedisLike {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, options: { EX: number }): Promise<unknown>;
  incr(key: string): Promise<number>;
  quit(): Promise<unknown>;
}

interface RedisOptions {
  client: RedisLike;
  ttlSeconds: number;
  /** Préfixe des clés : plusieurs applications peuvent partager un Redis. */
  prefix: string;
  logger: Logger;
}

/**
 * Cache partagé entre les instances et les commandes (la tâche de nuit tourne parfois dans un autre processus).
 * Clés `<préfixe>:analytics:<version>:<lecture>` ; la synchronisation incrémente la version, ce qui rend les anciennes
 * entrées introuvables sans `SCAN` ni suppression (elles expirent d'elles-mêmes). Redis en panne : on lit MySQL, sans erreur.
 */
export function redisCache({ client, ttlSeconds, prefix, logger }: RedisOptions): AnalyticsCache {
  const versionKey = `${prefix}:analytics:version`;
  const inFlight = new Map<string, Promise<unknown>>();
  let down = false;
  /** Une panne n'est signalée qu'une fois, pas à chaque lecture. */
  const failed = (error: unknown) => {
    if (!down) logger.warn({ err: error }, 'Redis indisponible : les chiffres sont lus dans MySQL');
    down = true;
  };

  async function lookup(key: string): Promise<{ full: string; hit?: unknown } | undefined> {
    try {
      const full = `${prefix}:analytics:${(await client.get(versionKey)) ?? '0'}:${key}`;
      const raw = await client.get(full);
      down = false;
      if (raw === null) return { full };
      try {
        return { full, hit: JSON.parse(raw) };
      } catch {
        return { full }; // entrée illisible : comme une absence, elle sera réécrite
      }
    } catch (error) {
      failed(error);
      return undefined;
    }
  }

  return {
    async remember<T>(key: string, compute: () => Promise<T>): Promise<T> {
      const found = await lookup(key);
      if (!found) return compute();
      if (found.hit !== undefined) return found.hit as T;
      const pending = inFlight.get(found.full);
      if (pending) return pending as Promise<T>;
      const value = compute();
      inFlight.set(found.full, value);
      try {
        const result = await value;
        await client.set(found.full, JSON.stringify(result), { EX: ttlSeconds }).catch(failed);
        return result;
      } finally {
        inFlight.delete(found.full);
      }
    },
    async invalidate() {
      await client.incr(versionKey).catch(failed);
    },
    close: async () => void (await client.quit().catch(() => undefined)),
  };
}

interface FactoryOptions {
  config: Config;
  clock: Clock;
  logger: Logger;
  /** Ouvre la connexion (lib/redis.ts) ; injectée pour que ce fichier ne dépende pas du paquet `redis`. */
  connect: (settings: { url: string; connectTimeoutMs: number }, logger: Logger) => RedisLike;
}

/** Redis si `REDIS_URL` est définie, sinon le cache du processus. */
export function createAnalyticsCache({ config, clock, logger, connect }: FactoryOptions): AnalyticsCache {
  const { url, keyPrefix, connectTimeoutMs } = config.redis;
  const ttlSeconds = config.analytics.cacheSeconds;
  if (!url) return memoryCache({ clock, ttlSeconds, maxEntries: config.analytics.cacheMaxEntries });
  return redisCache({ client: connect({ url, connectTimeoutMs }, logger), ttlSeconds, prefix: keyPrefix, logger });
}
