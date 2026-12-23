import type { TranslationWarning } from '@fjkm/contracts';

const digits = (text: string) => (text.match(/\p{Nd}+/gu) ?? []).sort().join(',');

/**
 * Contrôles après traduction automatique : un écart devient un avertissement, la proposition reste modifiable.
 * `lost` : termes protégés dont le marqueur a disparu (ils ont été altérés).
 */
export function checkTranslation(field: string, source: string, result: string, lost: readonly string[], tolerance: number): TranslationWarning[] {
  const warnings: TranslationWarning[] = lost.map((term) => ({ code: 'GLOSSARY_TERM_ALTERED', field, term }));
  if (source.trim() && !result.trim()) return [...warnings, { code: 'EMPTY_RESULT', field }];
  if (digits(source) !== digits(result)) warnings.push({ code: 'NUMBERS_CHANGED', field });
  if (tolerance > 0 && result.length > Math.ceil(source.length * tolerance)) warnings.push({ code: 'LENGTH_EXCEEDED', field });
  return warnings;
}
