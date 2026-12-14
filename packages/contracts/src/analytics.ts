import { z } from 'zod';
import { MONTHS_PER_YEAR, DAYS_PER_WEEK } from './calendar.js';

/** Limites partagées par l'API et le tableau de bord (une seule définition). */
export const ANALYTICS_LIMITS = {
  /** Années acceptées par `years=` : bornes de la série et nombre maximal par demande. */
  minYear: 2000,
  maxYear: 2100,
  maxYears: 10,
  /** Longueur des courbes des cartes (mois courant compris). */
  seriesMonths: 6,
} as const;
/** Code du regroupement « autres pays » ; l'interface le traduit. */
export const OTHER_COUNTRY_CODE = 'other';
/** Un code pays ISO 3166-1 alpha-2 ; GA4 renvoie aussi `(not set)`, rangé sous « autres ». */
export const COUNTRY_CODE = /^[A-Z]{2}$/;

/** Mois au format `YYYY-MM` (de 01 à 12). */
export const monthSchema = z.string().regex(/^[0-9]{4}-(0[1-9]|1[0-2])$/);
export type Month = z.infer<typeof monthSchema>;

export const monthQuerySchema = z.strictObject({ month: monthSchema.optional() });

/** `years=2024,2025` : entiers entre 2000 et 2100, sans doublon, au plus dix, triés. */
export const yearsQuerySchema = z.strictObject({
  years: z
    .string()
    .regex(/^[0-9]{4}(,[0-9]{4})*$/)
    .transform((value) => [...new Set(value.split(',').map(Number))].sort((a, b) => a - b))
    .pipe(z.array(z.number().int().min(ANALYTICS_LIMITS.minYear).max(ANALYTICS_LIMITS.maxYear)).max(ANALYTICS_LIMITS.maxYears)),
});

/** Mois d'un instant, lu dans le fuseau d'affichage (une minute après minuit à Madagascar est le mois suivant). */
export function monthOf(date: Date, timeZone: string): Month {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit' }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}`;
}

/** Premier et dernier jour du mois, au format `YYYY-MM-DD`. */
export function monthRange(month: Month): { from: string; to: string } {
  const [year = 0, number = 0] = month.split('-').map(Number);
  const last = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, '0')}` };
}

/** Le mois situé `delta` mois après `month` (négatif : avant). */
export function shiftMonth(month: Month, delta: number): Month {
  const [year = 0, number = 0] = month.split('-').map(Number);
  const at = new Date(Date.UTC(year, number - 1 + delta, 1));
  return `${at.getUTCFullYear()}-${String(at.getUTCMonth() + 1).padStart(2, '0')}`;
}

/** Les `count` mois qui finissent à `month` (compris), du plus ancien au plus récent. */
export function previousMonths(month: Month, count: number): Month[] {
  return Array.from({ length: count }, (_, index) => shiftMonth(month, index - (count - 1)));
}

const count = z.number().int().min(0);
const series = z.array(count).length(ANALYTICS_LIMITS.seriesMonths);
const card = z.object({ value: count, prev: count, series });
/** Secondes moyennes par visiteur ; `null` quand GA4 n'a rien mesuré ce mois-là (ce n'est pas « zéro seconde »). */
const seconds = count.nullable();
const durationCard = z.object({ value: seconds, prev: seconds, series: z.array(seconds).length(ANALYTICS_LIMITS.seriesMonths) });

export const buttonClicksSchema = z.object({ id: z.string(), label: z.string(), clicks: count });
export const analyticsOverviewSchema = z.object({
  month: monthSchema,
  previousMonth: monthSchema,
  visitors: card,
  actions: card.extend({ perVisitor: z.number().min(0), top: z.array(buttonClicksSchema) }),
  incidents: card,
  engagement: durationCard,
});
/** Temps d'engagement moyen d'une page, en secondes par visiteur de la page. */
export const pageEngagementRowSchema = z.object({ pageId: z.string(), name: z.string(), seconds: count });
export const countryShareSchema = z.object({ code: z.string(), name: z.string(), visits: count });
export const heatmapRowSchema = z.object({ pageId: z.string(), name: z.string(), days: z.array(count).length(DAYS_PER_WEEK) });
export const monthlySeriesSchema = z.object({ years: z.array(z.number().int()), values: z.record(z.string(), z.array(count).length(MONTHS_PER_YEAR)) });

export const SYNC_STATES = ['never', 'ok', 'failed', 'not_configured'] as const;
export const syncStatusSchema = z.object({
  configured: z.boolean(),
  status: z.enum(SYNC_STATES),
  /** Dernière synchronisation réussie. */
  syncedAt: z.string().nullable(),
  /** Dernière tentative, réussie ou non : change à chaque passage, ce qui permet d'attendre la fin d'un passage lancé. */
  attemptedAt: z.string().nullable().optional(),
  /** Raison d'un échec, sans donnée sensible. */
  error: z.string().optional(),
});

export type AnalyticsOverview = z.infer<typeof analyticsOverviewSchema>;
export type ButtonClicks = z.infer<typeof buttonClicksSchema>;
export type CountryShare = z.infer<typeof countryShareSchema>;
export type HeatmapRow = z.infer<typeof heatmapRowSchema>;
export type PageEngagementRow = z.infer<typeof pageEngagementRowSchema>;
export type MonthlySeries = z.infer<typeof monthlySeriesSchema>;
export type SyncStatus = z.infer<typeof syncStatusSchema>;

/** Couverture des traductions : fiches publiées d'un type, réparties selon l'état de leur traduction dans une langue. */
export const translationCoverageRowSchema = z.object({
  locale: z.string(),
  entityType: z.string(),
  total: count,
  approved: count,
  machine: count,
  draft: count,
  missing: count,
  outdated: count,
});
export type TranslationCoverageRow = z.infer<typeof translationCoverageRowSchema>;
