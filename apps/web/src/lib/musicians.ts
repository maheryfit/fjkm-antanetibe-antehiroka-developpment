import type { PublicMusician } from '@fjkm/contracts';

/** Lignes « année · noms » de l'histoire de l'orgue : les musiciens d'une même année sont réunis sur une ligne, dans l'ordre de l'API. */
export function musicianRows(musicians: readonly PublicMusician[]): [string, string][] {
  const rows = new Map<string, string[]>();
  for (const { name, yearsLabel, startYear } of musicians) {
    const year = yearsLabel ?? (startYear === null ? '' : String(startYear));
    rows.set(year, [...(rows.get(year) ?? []), name]);
  }
  return [...rows].map(([year, names]) => [year, names.join(', ')]);
}
