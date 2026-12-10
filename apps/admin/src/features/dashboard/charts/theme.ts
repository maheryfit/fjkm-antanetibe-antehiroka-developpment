import { CHART } from '../../../config/charts';

const cssVariable = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Couleur de série `n` (à partir de 0), lue des jetons `--chart-1…6` : jamais une couleur écrite ici. */
export const seriesColor = (n: number): string => cssVariable(`--chart-${(n % CHART.seriesColors) + 1}`);
export const otherColor = (): string => cssVariable('--chart-other');
export const gridColor = (): string => cssVariable('--color-border');
export const textColor = (): string => cssVariable('--color-text-muted');

/** Mouvement réduit : le graphique s'affiche sans animation. */
export const motionOptions = (): { animation?: false } =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? { animation: false } : {};
