import { MACHINE_FORBIDDEN_FIELDS, TRANSLATABLE_FIELDS, type TranslationEntityType, type TranslationSuggestInput, type TranslationWarning } from '@fjkm/contracts';
import type { Database } from '../../db/client.js';
import type { Auth } from '../../http/routes.js';
import type { Clock } from '../../lib/clock.js';
import { AppError } from '../../lib/errors.js';
import type { Meta } from '../roles/service.js';
import { checkTranslation } from './checks.js';
import { loadProtectedTerms, mask, unmask } from './glossary.js';
import type { TranslationProvider } from './provider.js';
import type { Quota } from './quota.js';
import { assertExpectedVersion, assertKnownFields, type Fields, type Row } from './rows.js';
import { sourceHash, type SourceRecord } from './sources.js';
import { upsertTranslation, withLockedRow, type Target, type Values } from './store.js';

/** Un texte à traduire : un champ, ou un élément d'une liste de paragraphes (`facts`). */
export interface Item {
  field: string;
  index?: number;
  text: string;
}

/** Ce que la proposition renvoie : les textes traduits, les avertissements et les champs écartés. */
export interface Draft {
  locale: string;
  fields: Record<string, unknown>;
  warnings: TranslationWarning[];
  skipped: string[];
  provider: { name: string };
}

/** Les champs demandés (tous ceux du registre par défaut) ; une clé inconnue est refusée. */
export function requestedFields(type: TranslationEntityType, input: TranslationSuggestInput): string[] {
  const registry: readonly string[] = TRANSLATABLE_FIELDS[type];
  const wanted = input.fields ?? [...registry];
  assertKnownFields(wanted, registry);
  return wanted;
}

const itemsOf = (field: string, value: unknown): Item[] => {
  if (typeof value === 'string' && value.trim()) return [{ field, text: value }];
  if (!Array.isArray(value)) return [];
  return value.flatMap((part, index): Item[] => (typeof part === 'string' && part.trim() ? [{ field, index, text: part }] : []));
};

/** Les textes à envoyer ; les champs interdits à la machine (versets…) et ceux sans texte sont écartés, jamais envoyés. */
export function collectItems(source: SourceRecord, wanted: readonly string[]): { items: Item[]; skipped: string[] } {
  const forbidden: readonly string[] = MACHINE_FORBIDDEN_FIELDS[source.type] ?? [];
  const items: Item[] = [];
  const skipped: string[] = [];
  for (const field of wanted) {
    const found = forbidden.includes(field) ? [] : itemsOf(field, source.fields[field]);
    if (found.length === 0) skipped.push(field);
    else items.push(...found);
  }
  return { items, skipped };
}

/** Range un texte traduit à sa place (champ, ou élément de la liste) et recueille ses avertissements. */
function place(draft: Draft, source: SourceRecord, item: Item, back: ReturnType<typeof unmask>, tolerance: number): void {
  draft.warnings.push(...checkTranslation(item.field, item.text, back.text, back.lost, tolerance));
  if (item.index === undefined) {
    draft.fields[item.field] = back.text;
    return;
  }
  const list = (draft.fields[item.field] ??= (source.fields[item.field] as unknown[]).map(() => '')) as string[];
  list[item.index] = back.text;
}

interface Translator {
  db: Database;
  provider: TranslationProvider;
  quota: Quota;
  tolerance: number;
  sourceLocale: string;
}

interface AuditContext {
  userId: string;
  ip: string;
  requestId: string;
  changes: Record<string, unknown>;
}

/**
 * Masque les noms propres du glossaire, réserve le quota, appelle le fournisseur, puis remet les noms propres et range chaque
 * résultat dans `draft` avec ses contrôles (termes, nombres, longueur).
 */
export async function translateItems(translator: Translator, items: Item[], source: SourceRecord, draft: Draft, audit: AuditContext): Promise<void> {
  const { db, provider, quota, tolerance, sourceLocale } = translator;
  const terms = await loadProtectedTerms(db);
  const masked = items.map((item) => mask(item.text, terms));
  const chars = masked.reduce((sum, { text }) => sum + text.length, 0);
  await quota.reserve(chars, { ...audit, changes: { ...audit.changes, chars, provider: provider.name } });
  const translated = await provider.translate(masked.map(({ text }) => text), sourceLocale, draft.locale);
  items.forEach((item, position) => place(draft, source, item, unmask(translated[position] ?? '', masked[position]?.used ?? new Map()), tolerance));
}

/** Une proposition machine ne remplace jamais le travail d'une personne, ni une traduction déjà approuvée. */
function assertMachineMayWrite(current: Row | undefined, expected: number | undefined): void {
  if (current && (current.origin !== 'machine' || current.reviewStatus === 'approved')) throw new AppError('CONFLICT_VERSION');
  assertExpectedVersion(current, expected);
}

/** Enregistre la proposition à l'état « Machine » : jamais publique avant l'approbation d'une personne. */
export function saveSuggestion(deps: { db: Database; clock: Clock }, who: { auth: Auth; meta: Meta }, target: Target, source: SourceRecord, draft: Draft, expected: number | undefined): Promise<void> {
  return withLockedRow(deps.db, deps.clock, target, async (tx, now, current) => {
    assertMachineMayWrite(current, expected);
    const values: Values = {
      fields: { ...(current?.fields as Fields | undefined), ...draft.fields },
      reviewStatus: 'machine',
      origin: 'machine',
      mtProvider: draft.provider.name,
      mtAt: now,
      mtWarnings: draft.warnings,
      sourceHash: sourceHash(source.fields),
      isOutdated: false,
      approvedBy: null,
      approvedAt: null,
      updatedBy: who.auth.userId,
      updatedAt: now,
    };
    await upsertTranslation(tx, { ...who, now }, target, current, values, { fields: Object.keys(draft.fields), origin: 'machine' });
  });
}
