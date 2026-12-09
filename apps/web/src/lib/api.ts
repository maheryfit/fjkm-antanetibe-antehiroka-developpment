import { publicMetaSchema, type PublicMeta } from '@fjkm/contracts';
import { z } from 'zod';
import { webEnv } from '../config/env';

/** Erreur de l'API publique : un code stable, jamais l'adresse interne ni le corps reçu. */
export class PublicApiError extends Error {
  constructor(
    readonly status: number | null,
    readonly code: string,
  ) {
    super(`Public API error: ${code}`);
    this.name = 'PublicApiError';
  }
}

export interface GetOptions {
  /** Absent : la route ne dépend pas de la langue (`/languages`, `/sitemap`). */
  locale?: string;
  tags: string[];
  revalidate?: number;
}

const PATH = /^[/][a-z0-9-]+(?:[/][A-Za-z0-9_.:-]+)*$/;
const PROBLEM_CODE = /^[A-Z][A-Z0-9_]{2,60}$/;

async function request(path: string, options: GetOptions): Promise<unknown> {
  if (!PATH.test(path) || path.split('/').includes('..')) throw new PublicApiError(null, 'INVALID_PATH');
  const env = webEnv();
  const target = new URL(`${env.apiInternalUrl}/public${path}`);
  if (options.locale !== undefined) target.searchParams.set('lang', options.locale);
  let response: Response;
  try {
    response = await fetch(target, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(env.apiTimeoutMs),
      next: { tags: options.tags, revalidate: options.revalidate ?? env.revalidateSeconds },
    });
  } catch {
    throw new PublicApiError(null, 'UPSTREAM_UNAVAILABLE');
  }
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    body = undefined;
  }
  if (!response.ok) {
    const code = typeof body === 'object' && body !== null && 'code' in body ? (body as { code: unknown }).code : undefined;
    throw new PublicApiError(response.status, typeof code === 'string' && PROBLEM_CODE.test(code) && response.status < 500 ? code : 'UPSTREAM_ERROR');
  }
  return body;
}

/** Lecture publique avec `meta` (langue servie, repli) : la réponse est validée, sinon l'appel échoue. */
export async function publicGet<T>(path: string, schema: z.ZodType<T>, options: GetOptions): Promise<{ data: T; meta: PublicMeta }> {
  const parsed = z.object({ data: schema, meta: publicMetaSchema }).safeParse(await request(path, options));
  if (!parsed.success) throw new PublicApiError(null, 'INVALID_RESPONSE');
  return parsed.data;
}

/** Lecture publique sans `meta` (`/languages`, `/sitemap`). */
export async function publicGetData<T>(path: string, schema: z.ZodType<T>, options: GetOptions): Promise<T> {
  const parsed = z.object({ data: schema }).safeParse(await request(path, options));
  if (!parsed.success) throw new PublicApiError(null, 'INVALID_RESPONSE');
  return parsed.data.data;
}
