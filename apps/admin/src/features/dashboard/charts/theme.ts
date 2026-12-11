import { CHART } from '../../../config/charts';

const cssVariable = (name: string): string => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

/** Couleur de série `n` (à partir de 0), lue des jetons `--chart-1…6` : jamais une couleur écrite ici. */
export const seriesColor = (n: number): string => cssVariable(`--chart-${(n % CHART.seriesColors) + 1}`);
export const otherColor = (): string => cssVariable('--chart-other');
export const gridColor = (): string => cssVariable('--color-border');
export const textColor = (): string => cssVariable('--color-text-muted');
export const surfaceColor = (): string => cssVariable('--color-surface');
const STATUS_TOKENS = { ok: '--color-success', degraded: '--color-warning', down: '--color-danger' } as const;
export const statusColor = (status: keyof typeof STATUS_TOKENS): string => cssVariable(STATUS_TOKENS[status]);

/** Mouvement réduit : le graphique s'affiche sans animation. */
export const motionOptions = (): { animation?: false } =>
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? { animation: false } : {};
