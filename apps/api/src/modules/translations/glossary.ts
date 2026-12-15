import { asc, eq, sql } from 'drizzle-orm';
import type { Database } from '../../db/client.js';
import { glossaryTerms } from '../../db/schema/index.js';

/** Un terme du glossaire que la traduction automatique ne doit pas toucher (noms propres, sigles). */
export interface ProtectedTerm {
  term: string;
}

/** Termes « ne pas traduire », les plus longs d'abord (« Antanetibe Fitiavana » avant « Antanetibe »). */
export async function loadProtectedTerms(db: Pick<Database, 'select'>): Promise<ProtectedTerm[]> {
  return db
    .select({ term: glossaryTerms.term })
    .from(glossaryTerms)
    .where(eq(glossaryTerms.doNotTranslate, true))
    .orderBy(sql`char_length(${glossaryTerms.term}) desc`, asc(glossaryTerms.term));
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Marqueur sans ponctuation : il traverse la traduction intact (vérifié sur le service), contrairement à des crochets ou des symboles. */
const marker = (index: number) => `ZXQ${index}ZX`;

export interface Masked {
  text: string;
  /** Marqueur posé ⇒ terme d'origine. */
  used: Map<string, string>;
}

/**
 * Remplace chaque terme protégé par un marqueur avant l'envoi : le fournisseur ne voit jamais le nom propre,
 * il ne peut donc pas le traduire (« Antanetibe Fitiavana » devenait « Internet de l'Amour »).
 * Un terme ne compte que comme mot entier, avec la casse du glossaire.
 */
export function mask(text: string, terms: readonly ProtectedTerm[]): Masked {
  const used = new Map<string, string>();
  let out = text;
  terms.forEach(({ term }, index) => {
    const found = new RegExp(`(?<![\\p{L}\\p{N}])${escape(term)}(?![\\p{L}\\p{N}])`, 'gu');
    if (!found.test(out)) return;
    out = out.replace(found, marker(index));
    used.set(marker(index), term);
  });
  return { text: out, used };
}

/** Remet les termes d'origine ; `lost` : termes dont le marqueur a disparu ou changé dans la traduction. */
export function unmask(text: string, used: ReadonlyMap<string, string>): { text: string; lost: string[] } {
  let out = text;
  const lost: string[] = [];
  for (const [token, term] of used) {
    if (!out.includes(token)) lost.push(term);
    out = out.replaceAll(token, term);
  }
  return { text: out, lost };
}
