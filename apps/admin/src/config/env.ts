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
  VITE_AUTH_CHANNEL_NAME: z.string().min(1).default('fjkm-auth'),
  VITE_AUTH_HEARTBEAT_SECONDS: z.coerce.number().int().positive().default(60),
  VITE_QUERY_STALE_SECONDS: z.coerce.number().int().min(0).default(30),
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
    authChannelName: e.VITE_AUTH_CHANNEL_NAME,
    heartbeatSeconds: e.VITE_AUTH_HEARTBEAT_SECONDS,
    queryStaleSeconds: e.VITE_QUERY_STALE_SECONDS,
  };
}

export const adminEnv = () => parseAdminEnv(import.meta.env);
