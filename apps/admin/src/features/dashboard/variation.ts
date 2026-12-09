export type Variation = { kind: 'up' | 'down'; ratio: number } | { kind: 'flat' } | { kind: 'none' };

/** Évolution par rapport au mois précédent. Un mois précédent vide ne donne pas de pourcentage (division par zéro). */
export function variation(value: number, prev: number): Variation {
  if (prev === 0) return value === 0 ? { kind: 'flat' } : { kind: 'none' };
  const ratio = (value - prev) / prev;
  if (ratio === 0) return { kind: 'flat' };
  return { kind: ratio > 0 ? 'up' : 'down', ratio: Math.abs(ratio) };
}
