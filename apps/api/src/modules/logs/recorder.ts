import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import type { Logger } from 'pino';
import type { Database } from '../../db/client.js';
import { errorLogs } from '../../db/schema/index.js';
import type { Clock } from '../../lib/clock.js';

export interface Failure {
  status: number;
  path: string;
  error: unknown;
  requestId?: string;
}

const MESSAGE_MAX = 500;
const STACK_MAX = 20_000;
const PATH_MAX = 255;

/** Valeurs citées et adresses : ce sont des données, jamais gardées. */
const redact = (text: string) => text.replace(/'[^']*'|"[^"]*"/g, '?').replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '?');

/**
 * Ce qu'on garde d'une erreur : la première ligne du message de sa cause (celui d'une requête refusée porte ses
 * paramètres sur les lignes suivantes), sans valeurs citées, et les seules lignes de pile.
 */
export function describeError(error: unknown): { message: string; stack: string | null } {
  const outer = error instanceof Error ? error : new Error(String(error));
  const root = outer.cause instanceof Error ? outer.cause : outer;
  const message = redact(root.message.split('\n')[0] ?? '').slice(0, MESSAGE_MAX) || root.name;
  const frames = (outer.stack ?? '').split('\n').filter((line) => /^\s+at /.test(line));
  return { message, stack: frames.length > 0 ? frames.join('\n').slice(0, STACK_MAX) : null };
}

/** SHA-1(source|code|chemin normalisé|message normalisé) (DATABASE.md). */
export function fingerprintOf({ source, code, path, message }: { source: string; code: number; path: string; message: string }): string {
  const plain = (text: string) => redact(text).replace(/\d+/g, 'N');
  return createHash('sha1').update(`${source}|${code}|${plain(path)}|${plain(message)}`).digest('hex');
}

/** Une ligne par empreinte ; une erreur résolue qui revient redevient ouverte. N'échoue jamais pour l'appelant. */
export const createErrorRecorder =
  ({ db, clock, logger }: { db: Database; clock: Clock; logger: Pick<Logger, 'error'> }) =>
  async ({ status, path, error }: Failure): Promise<void> => {
    const { message, stack } = describeError(error);
    const now = clock();
    const row = { source: 'api' as const, level: 'error' as const, code: status, path: path.slice(0, PATH_MAX), message, stack };
    try {
      await db
        .insert(errorLogs)
        .values({ ...row, fingerprint: fingerprintOf(row), firstSeenAt: now, lastSeenAt: now })
        .onDuplicateKeyUpdate({ set: { occurrences: sql`occurrences + 1`, lastSeenAt: now, message, stack, resolvedAt: null, resolvedBy: null } });
    } catch (failure) {
      logger.error({ err: failure }, 'journalisation d’erreur impossible');
    }
  };
