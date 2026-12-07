import type { Config } from '../../config/env.js';

type Rules = Config['auth']['lock'];

/** Un verrou à chaque multiple du seuil, doublé à chaque fois jusqu'au plafond (AUTH §4.1). */
export function lockSeconds(failures: number, rules: Rules): number {
  if (failures === 0 || failures % rules.maxAttempts !== 0) return 0;
  return Math.min(rules.baseSeconds * 2 ** (failures / rules.maxAttempts - 1), rules.maxSeconds);
}

export const isStale = (lastFailure: Date | undefined, now: Date, rules: Rules): boolean =>
  lastFailure !== undefined && now.getTime() - lastFailure.getTime() > rules.resetMinutes * 60_000;

export const secondsUntil = (until: Date | null | undefined, now: Date): number =>
  until ? Math.max(0, Math.ceil((until.getTime() - now.getTime()) / 1000)) : 0;

const GHOSTS_MAX = 10_000;

/** Même verrou pour les e-mails sans compte : sinon la réponse 423 révélerait lesquels existent. */
// ponytail: en mémoire et borné (le plus ancien sort) ; le limiteur par adresse couvre le balayage massif.
export function createGhostLock(rules: Rules) {
  const entries = new Map<string, { failures: number; lastFailure: Date; until: Date | null }>();
  return {
    remaining: (email: string, now: Date): number => secondsUntil(entries.get(email)?.until, now),
    fail(email: string, now: Date): number {
      const previous = entries.get(email);
      const failures = !previous || isStale(previous.lastFailure, now, rules) ? 1 : previous.failures + 1;
      const seconds = lockSeconds(failures, rules);
      entries.delete(email);
      entries.set(email, { failures, lastFailure: now, until: seconds ? new Date(now.getTime() + seconds * 1000) : null });
      const oldest = entries.keys().next().value;
      if (entries.size > GHOSTS_MAX && oldest !== undefined) entries.delete(oldest);
      return seconds;
    },
  };
}
