import { DAYS_PER_WEEK, MONTHS_PER_YEAR } from '@fjkm/contracts';

/** Réglages des graphiques du tableau de bord : aucune valeur de dessin écrite dans les composants. */
export const CHART = {
  /** Nombre de jetons `--chart-1…n` définis dans design-tokens ; au-delà, les couleurs se répètent. */
  seriesColors: 6,
  /** Courbe des cartes : lissage et épaisseur du trait. */
  lineTension: 0.3,
  lineWidth: 2,
} as const;

/** Noms de mois et de jours : on les demande à `Intl` à partir de dates fixes, dans la langue de l'interface. */
const YEAR_START_UTC = Date.UTC(2000, 0, 1);
const MONDAY_UTC = Date.UTC(2024, 0, 1); // un lundi

export const monthNames = (locale: string): string[] => {
  const format = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  return Array.from({ length: MONTHS_PER_YEAR }, (_, index) => format.format(new Date(new Date(YEAR_START_UTC).setUTCMonth(index))));
};

/** Lundi en premier. */
export const weekdayNames = (locale: string): string[] => {
  const format = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  return Array.from({ length: DAYS_PER_WEEK }, (_, index) => format.format(new Date(new Date(MONDAY_UTC).setUTCDate(1 + index))));
};
