import { MS_PER_HOUR, MS_PER_SECOND } from '@fjkm/contracts';
import { createHash } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { Request } from 'express';
import type { Logger } from 'pino';
import type { Config } from '../config/env.js';
import type { Database } from '../db/client.js';
import { idempotencyKeys } from '../db/schema/index.js';
import type { Clock } from '../lib/clock.js';
import { isDuplicate } from '../lib/db-errors.js';
import { AppError } from '../lib/errors.js';
import type { Reply } from './routes.js';

/** En-tête envoyé par le client ; facultatif : sans lui, la route se comporte comme avant. */
export const IDEMPOTENCY_HEADER = 'Idempotency-Key';
/** En-tête de réponse : la réponse est celle d'une création déjà faite, rien n'a été créé de nouveau. */
export const REPLAYED_HEADER = 'Idempotent-Replayed';

const KEY_PATTERN = /^[A-Za-z0-9_-]{16,64}$/;
/** Une clé peut disparaître ou être reprise entre deux lectures : on recommence quelques fois, pas indéfiniment. */
const MAX_CLAIM_ATTEMPTS = 3;
/** Délai conseillé au client quand la même création est encore en cours. */
const RETRY_AFTER_SECONDS = 1;

const sha256 = (value: string | Buffer) => createHash('sha256').update(value).digest('hex');

/** La clé de la requête, ou `undefined` sans en-tête ; une clé mal formée est refusée (jamais ignorée). */
export function idempotencyKeyOf(req: Request): string | undefined {
  const given = req.get(IDEMPOTENCY_HEADER);
  if (given === undefined) return undefined;
  if (!KEY_PATTERN.test(given)) {
    throw new AppError('VALIDATION_ERROR', {
      errors: [{ field: IDEMPOTENCY_HEADER, code: 'invalid', message: 'Idempotency-Key must be 16 to 64 characters: letters, digits, "-" and "_".' }],
    });
  }
  return given;
}

/** Forme stable d'une valeur : clés triées, fichier remplacé par son empreinte (l'ordre des champs ne change pas l'empreinte). */
async function canonical(value: unknown): Promise<unknown> {
  if (value instanceof File) return { file: sha256(Buffer.from(await value.arrayBuffer())), name: value.name, type: value.type };
  if (Array.isArray(value)) return Promise.all(value.map(canonical));
  if (value !== null && typeof value === 'object') {
    const entries = await Promise.all(Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(async ([key, item]) => [key, await canonical(item)] as const));
    return Object.fromEntries(entries);
  }
  return value;
}

/** Empreinte d'une requête : la même clé ne peut servir qu'à la même route avec les mêmes paramètres et le même contenu. */
export async function fingerprintOf(route: { method: string; path: string }, input: { params: unknown; body: unknown }): Promise<string> {
  return sha256(JSON.stringify([route.method, route.path, await canonical(input.params), await canonical(input.body)]));
}

interface Stored {
  data?: unknown;
  meta?: unknown;
  etag?: string | number;
}

/** Seule une réponse JSON enveloppée (`data`) se rejoue ; un fichier, un export ou un 204 n'ont rien à rejouer. */
const replayable = (reply: Reply | undefined): reply is Reply =>
  reply !== undefined && reply.data !== undefined && reply.file === undefined && reply.text === undefined && reply.raw === undefined;

export interface IdempotencyDependencies {
  config: Config;
  db: Database;
  clock: Clock;
  logger?: Logger | undefined;
}

export interface Outcome {
  reply: Reply | undefined;
  /** Vrai quand la réponse vient de la première exécution : la création n'a pas été refaite. */
  replayed: boolean;
}

/**
 * Création idempotente (API.md §1.4). La ligne est posée « en cours » AVANT d'exécuter la route : deux requêtes simultanées avec la
 * même clé ne peuvent donc pas créer deux fiches (la seconde est refusée en attendant, puis rejouée). Seul un succès est conservé :
 * une erreur libère la clé, la personne peut corriger puis réessayer avec la même.
 */
export function createIdempotency({ config, db, clock, logger }: IdempotencyDependencies) {
  const ttlMs = config.idempotency.ttlHours * MS_PER_HOUR;
  const lockMs = config.idempotency.lockSeconds * MS_PER_SECOND;
  const where = (userId: string, key: string) => and(eq(idempotencyKeys.userId, userId), eq(idempotencyKeys.idemKey, key));

  async function claim(userId: string, key: string, fingerprint: string): Promise<{ replay: Reply } | { claimed: true }> {
    for (let attempt = 0; attempt < MAX_CLAIM_ATTEMPTS; attempt += 1) {
      const now = clock();
      try {
        await db.insert(idempotencyKeys).values({ userId, idemKey: key, fingerprint, state: 'processing', createdAt: now, expiresAt: new Date(now.getTime() + ttlMs) });
        return { claimed: true };
      } catch (error) {
        if (!isDuplicate(error)) throw error;
      }
      const [row] = await db.select().from(idempotencyKeys).where(where(userId, key));
      if (!row) continue; // supprimée entre-temps : on recommence
      if (row.expiresAt <= now) {
        await db.delete(idempotencyKeys).where(and(eq(idempotencyKeys.id, row.id), eq(idempotencyKeys.expiresAt, row.expiresAt)));
        continue;
      }
      if (row.fingerprint !== fingerprint) throw new AppError('IDEMPOTENCY_KEY_REUSED');
      if (row.state === 'done') {
        const stored = (row.response ?? {}) as Stored;
        return { replay: { status: row.responseStatus ?? 200, data: stored.data, ...(stored.meta !== undefined && { meta: stored.meta }), ...(stored.etag !== undefined && { etag: stored.etag }) } };
      }
      // « En cours » depuis trop longtemps : le processus qui l'avait posée s'est arrêté. Un seul appelant la reprend.
      if (now.getTime() - row.createdAt.getTime() >= lockMs) {
        const [taken] = await db
          .update(idempotencyKeys)
          .set({ createdAt: now })
          .where(and(eq(idempotencyKeys.id, row.id), eq(idempotencyKeys.state, 'processing'), eq(idempotencyKeys.createdAt, row.createdAt)));
        if (taken.affectedRows === 1) return { claimed: true };
        continue;
      }
      throw new AppError('IDEMPOTENCY_IN_PROGRESS', { retryAfterSeconds: RETRY_AFTER_SECONDS });
    }
    throw new AppError('IDEMPOTENCY_IN_PROGRESS', { retryAfterSeconds: RETRY_AFTER_SECONDS });
  }

  const release = (userId: string, key: string) =>
    db
      .delete(idempotencyKeys)
      .where(and(where(userId, key), eq(idempotencyKeys.state, 'processing')))
      .then(() => undefined)
      .catch((error: unknown) => logger?.warn({ err: error }, 'clé d’idempotence non libérée'));

  return {
    async run(userId: string, key: string, fingerprint: string, execute: () => Promise<Reply | undefined>): Promise<Outcome> {
      const claimed = await claim(userId, key, fingerprint);
      if ('replay' in claimed) return { reply: claimed.replay, replayed: true };

      let reply: Reply | undefined;
      try {
        reply = await execute();
      } catch (error) {
        await release(userId, key);
        throw error;
      }
      if (!replayable(reply)) {
        await release(userId, key);
        return { reply, replayed: false };
      }
      const stored: Stored = { data: reply.data, ...(reply.meta !== undefined && { meta: reply.meta }), ...(reply.etag !== undefined && { etag: reply.etag }) };
      try {
        await db.update(idempotencyKeys).set({ state: 'done', responseStatus: reply.status ?? 200, response: stored }).where(where(userId, key));
      } catch (error) {
        // La création a réussi : on ne la transforme pas en échec. La clé restera « en cours » puis sera reprise après le délai.
        logger?.warn({ err: error }, 'réponse d’idempotence non conservée');
      }
      return { reply, replayed: false };
    },
  };
}
export type Idempotency = ReturnType<typeof createIdempotency>;
