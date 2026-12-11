/** Horloge injectée dans les services : les tests avancent le temps sans attendre. */
export type Clock = () => Date;
export const systemClock: Clock = () => new Date();

/** Jour (`YYYY-MM-DD`) d'un instant dans un fuseau. */
export function dayOf(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
