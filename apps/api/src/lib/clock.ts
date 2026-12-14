/** Horloge injectée dans les services : les tests avancent le temps sans attendre. */
export type Clock = () => Date;
export const systemClock: Clock = () => new Date();

/** Premier instant (UTC) d'un jour `YYYY-MM-DD` compté dans un fuseau. */
export function dayStart(day: string, timeZone: string): Date {
  const midnight = new Date(`${day}T00:00:00Z`);
  const shown = (zone: string) => new Date(midnight.toLocaleString('en-US', { timeZone: zone })).getTime();
  return new Date(midnight.getTime() - (shown(timeZone) - shown('UTC')));
}

/** Jour (`YYYY-MM-DD`) d'un instant dans un fuseau. */
export function dayOf(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
