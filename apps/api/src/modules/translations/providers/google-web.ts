import { MS_PER_SECOND } from '@fjkm/contracts';
import type { Clock } from '../../../lib/clock.js';
import { AppError } from '../../../lib/errors.js';
import { HTTP_STATUS } from '../../../lib/http-status.js';
import type { TranslationProvider } from '../provider.js';

interface Options {
  endpoint: string;
  timeoutMs: number;
  minIntervalMs: number;
  cooldownSeconds: number;
  requestMaxChars: number;
  clock: Clock;
}

const FINISHED = /[^.!?…\n]*[.!?…\n]+\s*|[^.!?…\n]+$/g;

/** Coupe un long texte aux fins de phrase en morceaux d'au plus `max` caractères (un morceau garde ses espaces finaux). */
export function chunk(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const chunks: string[] = [];
  let current = '';
  for (const sentence of text.match(FINISHED) ?? [text]) {
    if (current && current.length + sentence.length > max) {
      chunks.push(current);
      current = '';
    }
    // Une phrase plus longue que la limite est coupée sans égard à la ponctuation.
    for (let at = 0; at < sentence.length; at += max) {
      const piece = sentence.slice(at, at + max);
      if (current && current.length + piece.length > max) {
        chunks.push(current);
        current = '';
      }
      current += piece;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

/** Le service répond `[[[traduction, original, …], …], …]` : les segments se concatènent. */
function translated(body: unknown): string {
  const segments = Array.isArray(body) ? (body[0] as unknown) : undefined;
  if (!Array.isArray(segments)) throw new AppError('TRANSLATION_PROVIDER_UNAVAILABLE', { detail: 'Unexpected provider response.' });
  return segments.map((segment) => (Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : '')).join('');
}

/**
 * Point d'accès gratuit de Google Traduction (non officiel : pas de contrat, pas de garantie).
 * Il est ménagé : requêtes une à une et espacées, aucun proxy ni rotation d'adresse ; à un refus (429, 403) il se tait
 * pendant `cooldownSeconds` au lieu d'insister. L'hôte vient de la configuration, jamais d'une entrée utilisateur.
 */
export function googleWebProvider({ endpoint, timeoutMs, minIntervalMs, cooldownSeconds, requestMaxChars, clock }: Options): TranslationProvider {
  let queue: Promise<unknown> = Promise.resolve();
  let lastAt = 0;
  let blockedUntil = 0;

  async function request(text: string, from: string, to: string): Promise<string> {
    const now = clock().getTime();
    if (now < blockedUntil) throw new AppError('TRANSLATION_PROVIDER_UNAVAILABLE', { retryAfterSeconds: Math.ceil((blockedUntil - now) / MS_PER_SECOND) });
    const wait = lastAt + minIntervalMs - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    lastAt = Date.now();
    const url = new URL('/translate_a/single', endpoint);
    url.search = new URLSearchParams({ client: 'gtx', sl: from, tl: to, dt: 't' }).toString();
    let response: Response;
    try {
      response = await fetch(url, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({ q: text }),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new AppError('TRANSLATION_PROVIDER_UNAVAILABLE', { cause: error });
    }
    if (response.status === HTTP_STATUS.tooManyRequests || response.status === HTTP_STATUS.forbidden) {
      blockedUntil = clock().getTime() + cooldownSeconds * MS_PER_SECOND;
      await response.body?.cancel();
      throw new AppError('TRANSLATION_PROVIDER_UNAVAILABLE', { retryAfterSeconds: cooldownSeconds });
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new AppError('TRANSLATION_PROVIDER_UNAVAILABLE', { detail: `Provider answered ${response.status}.` });
    }
    try {
      return translated(await response.json());
    } catch (error) {
      throw error instanceof AppError ? error : new AppError('TRANSLATION_PROVIDER_UNAVAILABLE', { cause: error });
    }
  }

  /** Traduit un texte, découpé si besoin ; les espaces et retours à la ligne de fin de chaque morceau sont conservés. */
  async function one(text: string, from: string, to: string): Promise<string> {
    let out = '';
    for (const part of chunk(text, requestMaxChars)) {
      const body = part.trimEnd();
      out += (body ? await request(body, from, to) : '') + part.slice(body.length);
    }
    return out;
  }

  return {
    name: 'google-web',
    // Un seul appel à la fois dans le processus : le trafic reste lent et régulier.
    translate(texts, from, to) {
      const run = queue.then(async () => {
        const result: string[] = [];
        for (const text of texts) result.push(text.trim() ? await one(text, from, to) : text);
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
}
