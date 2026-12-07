import { createHash, timingSafeEqual } from 'node:crypto';
import { revalidateTag } from 'next/cache';
import { z } from 'zod';
import { webEnv } from '../../../config/env';
import { resetLocalesCache } from '../../../lib/locales';
import { LANDING_TAGS, TAG_PATTERN } from '../../../lib/tags';

const MAX_TAGS = 50;
const body = z.strictObject({ tags: z.array(z.string().regex(TAG_PATTERN)).min(1).max(MAX_TAGS) });

const digest = (value: string) => createHash('sha256').update(value).digest();
const respond = (status: number) => new Response(null, { status });

/** Appelé par l'API après une publication : invalide les pages qui dépendent des étiquettes reçues. */
export async function POST(request: Request): Promise<Response> {
  const expected = `Bearer ${webEnv().revalidateSecret}`;
  // Comparaison à durée constante : on compare des empreintes de même longueur.
  if (!timingSafeEqual(digest(request.headers.get('authorization') ?? ''), digest(expected))) return respond(401);
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return respond(400);
  }
  const parsed = body.safeParse(payload);
  if (!parsed.success) return respond(422);
  for (const tag of parsed.data.tags) {
    if (tag === LANDING_TAGS.languages) resetLocalesCache();
    revalidateTag(tag, 'max');
  }
  return respond(204);
}
