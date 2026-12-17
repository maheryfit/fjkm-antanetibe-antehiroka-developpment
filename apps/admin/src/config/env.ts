import { UI_LOCALES } from '@fjkm/i18n';
import { z } from 'zod';

/** Fuseau d'affichage (PRD §7) : identique pour toutes les langues. */
export const DISPLAY_TIMEZONE = 'Indian/Antananarivo';

const schema = z.object({
  // Chemin relatif seulement : le back office et l'API partagent la même origine.
  VITE_API_BASE_PATH: z.string().regex(/^[/](?![/])/, 'chemin relatif attendu'),
  VITE_DEFAULT_LOCALE: z.enum(UI_LOCALES),
  VITE_APP_ENV: z.string().default('local'),
  VITE_RELEASE: z.string().default('dev'),
  // Vide ⇒ aucun suivi d'erreurs : le SDK n'est même pas chargé.
  VITE_SENTRY_DSN: z.union([z.literal(''), z.url({ protocol: /^https?$/ })]).default(''),
  VITE_SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(0),
  VITE_AUTH_CHANNEL_NAME: z.string().min(1).default('fjkm-auth'),
  VITE_AUTH_HEARTBEAT_SECONDS: z.coerce.number().int().positive().default(60),
  VITE_QUERY_STALE_SECONDS: z.coerce.number().int().min(0).default(30),
  // Tableau de bord : les chiffres sont gardés une heure (ils ne changent qu'à la synchronisation).
  VITE_ANALYTICS_STALE_SECONDS: z.coerce.number().int().min(0).default(3600),
  VITE_ANALYTICS_OUTDATED_HOURS: z.coerce.number().int().positive().default(36),
  VITE_ANALYTICS_STATUS_POLL_SECONDS: z.coerce.number().int().positive().default(3),
  VITE_ANALYTICS_YEARS_SHOWN: z.coerce.number().int().min(1).max(10).default(5),
  VITE_ANALYTICS_DEFAULT_YEARS: z.coerce.number().int().min(1).max(10).default(3),
  // Traductions : intervalle de relecture de l'avancement d'un lot « suggérer les manquantes ».
  VITE_TRANSLATION_BATCH_POLL_SECONDS: z.coerce.number().int().positive().default(2),
  // Traductions : la suggestion automatique (bouton d'une fiche et lot « suggérer les manquantes ») est masquée tant que cette
  // option n'est pas « true » : le fournisseur de traduction n'est pas encore choisi.
  VITE_TRANSLATION_SUGGEST_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

export function parseAdminEnv(env: Record<string, unknown>) {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${String(issue.path[0])}: ${issue.message}`);
    throw new Error(`Configuration invalide :\n- ${problems.join('\n- ')}`);
  }
  const e = parsed.data;
  return {
    apiBasePath: e.VITE_API_BASE_PATH,
    defaultLocale: e.VITE_DEFAULT_LOCALE,
    appEnv: e.VITE_APP_ENV,
    release: e.VITE_RELEASE,
    sentry: { dsn: e.VITE_SENTRY_DSN, tracesSampleRate: e.VITE_SENTRY_TRACES_SAMPLE_RATE },
    authChannelName: e.VITE_AUTH_CHANNEL_NAME,
    heartbeatSeconds: e.VITE_AUTH_HEARTBEAT_SECONDS,
    queryStaleSeconds: e.VITE_QUERY_STALE_SECONDS,
    analytics: {
      staleSeconds: e.VITE_ANALYTICS_STALE_SECONDS,
      outdatedHours: e.VITE_ANALYTICS_OUTDATED_HOURS,
      statusPollSeconds: e.VITE_ANALYTICS_STATUS_POLL_SECONDS,
      yearsShown: e.VITE_ANALYTICS_YEARS_SHOWN,
      defaultYears: Math.min(e.VITE_ANALYTICS_DEFAULT_YEARS, e.VITE_ANALYTICS_YEARS_SHOWN),
    },
    translation: { batchPollSeconds: e.VITE_TRANSLATION_BATCH_POLL_SECONDS, suggestEnabled: e.VITE_TRANSLATION_SUGGEST_ENABLED },
  };
}

export const adminEnv = () => parseAdminEnv(import.meta.env);
