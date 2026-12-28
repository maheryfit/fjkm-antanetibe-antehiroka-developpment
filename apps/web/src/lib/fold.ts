/**
 * Sépare une liste en une partie visible et une partie repliée. Replier un seul élément n'a pas de sens : sous deux éléments
 * en trop, tout reste visible.
 */
export function foldList<T>(items: readonly T[], visible: number): { shown: T[]; rest: T[] } {
  if (items.length - visible < 2) return { shown: [...items], rest: [] };
  return { shown: items.slice(0, visible), rest: items.slice(visible) };
}
