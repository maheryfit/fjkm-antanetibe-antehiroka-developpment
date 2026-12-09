import { LOCALE_CODE, type PublicLanguage } from '@fjkm/contracts';
import { asc, eq } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { languages } from '../../db/schema/index.js';
import { AppError } from '../../lib/errors.js';

const MAX_CODE_LENGTH = 20;

export interface Resolved {
  language: PublicLanguage;
  source: PublicLanguage;
  all: PublicLanguage[];
  /** Langue demandée, ses replis publics, puis la source. */
  chain: string[];
}

export async function listPublicLanguages(db: Database): Promise<PublicLanguage[]> {
  const rows = await db.select().from(languages).where(eq(languages.publicEnabled, true)).orderBy(asc(languages.sortOrder), asc(languages.code));
  return rows.map((row) => ({ code: row.code, nameNative: row.nameNative, direction: row.direction, isSource: row.isSource, fallbackCode: row.fallbackCode }));
}

/**
 * Langue demandée par `?lang=` : absente ⇒ source ; sinon un code exact, public. Tout le reste (inconnu, non public,
 * hostile, répété) est refusé sans jamais renvoyer la valeur. Ni `Accept-Language` ni cookie n'entrent en jeu.
 */
export async function resolveLocale(db: Database, raw: unknown): Promise<Resolved> {
  const all = await listPublicLanguages(db);
  const source = all.find((language) => language.isSource);
  if (!source) throw new Error('aucune langue source publique');
  let language = source;
  if (raw !== undefined) {
    const found = typeof raw === 'string' && raw.length <= MAX_CODE_LENGTH && LOCALE_CODE.test(raw) ? all.find((item) => item.code === raw) : undefined;
    if (!found) throw new AppError('LOCALE_NOT_ENABLED');
    language = found;
  }
  const chain = [language.code];
  for (let next = language.fallbackCode; next && !chain.includes(next); ) {
    const step = all.find((item) => item.code === next);
    if (!step) break;
    chain.push(step.code);
    next = step.fallbackCode;
  }
  if (!chain.includes(source.code)) chain.push(source.code);
  return { language, source, all, chain };
}
