import { UI_LOCALES } from '@fjkm/i18n';
import { z } from 'zod';

const DEFAULT_PORT = 3000;
const DEFAULT_REVALIDATE_SECONDS = 300;
const DEFAULT_API_TIMEOUT_MS = 5000;
const DEFAULT_COOKIE_NAME = 'fjkm_locale';
const DEFAULT_COOKIE_DAYS = 365;
const MAX_COOKIE_DAYS = 400;
const DEFAULT_CONSENT_COOKIE_NAME = 'fjkm_consent';
const DEFAULT_CONSENT_COOKIE_DAYS = 180;
const DEFAULT_SCENE_IDLE_TIMEOUT_MS = 3000;
const DEFAULT_BUTTON_EVENT = 'button_click';
const DEFAULT_BUTTON_PARAM = 'button_name';

const url = z.url({ protocol: /^https?$/ });
const flag = (fallback: 'true' | 'false') => z.enum(['true', 'false']).default(fallback).transform((value) => value === 'true');
const eventName = (fallback: string) => z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, 'nom en minuscules, chiffres et _').default(fallback);
const positive = (fallback: number) => z.coerce.number().int().min(1).default(fallback);

const schema = z.object({
  API_INTERNAL_URL: url,
  API_TIMEOUT_MS: positive(DEFAULT_API_TIMEOUT_MS),
  REVALIDATE_SECRET: z.string().min(1),
  ISR_REVALIDATE_SECONDS: positive(DEFAULT_REVALIDATE_SECONDS),
  LANGUAGES_REVALIDATE_SECONDS: positive(DEFAULT_REVALIDATE_SECONDS),
  NEXT_PUBLIC_SITE_URL: url,
  NEXT_PUBLIC_DEFAULT_LOCALE: z.enum(UI_LOCALES),
  NEXT_PUBLIC_LOCALE_DETECTION: flag('true'),
  NEXT_PUBLIC_LOCALE_COOKIE_NAME: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).default(DEFAULT_COOKIE_NAME),
  NEXT_PUBLIC_LOCALE_COOKIE_DAYS: positive(DEFAULT_COOKIE_DAYS).pipe(z.number().max(MAX_COOKIE_DAYS)),
  NEXT_PUBLIC_MAPS_EMBED_API_KEY: z.string().max(200).optional(),
  // Hôte seul (`media.example.org`, `localhost:4000`) : il entre dans la politique de contenu.
  NEXT_PUBLIC_API_MEDIA_HOST: z.string().regex(/^[A-Za-z0-9.-]+(:[0-9]{1,5})?$/).optional(),
  // Vide ⇒ aucun script de mesure, aucun bandeau, aucun hôte de Google dans la politique de contenu.
  NEXT_PUBLIC_GA4_MEASUREMENT_ID: z.string().regex(/^G-[A-Z0-9]{4,20}$/, 'identifiant de mesure GA4 attendu (G-XXXXXXXX)').optional(),
  // Conteneur Google Tag Manager : il porte alors les balises (GA4 compris) et remplace le chargement direct de GA4.
  NEXT_PUBLIC_GTM_CONTAINER_ID: z.string().regex(/^GTM-[A-Z0-9]{4,12}$/, 'identifiant de conteneur GTM attendu (GTM-XXXXXXX)').optional(),
  // Jeton de vérification de la Search Console (balise HTML) : public, posé en <meta> sur les pages ; vide ⇒ aucune balise.
  NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION: z.string().regex(/^[A-Za-z0-9_-]{20,100}$/, 'jeton de vérification Google attendu').optional(),
  NEXT_PUBLIC_CONSENT_REQUIRED: flag('true'),
  NEXT_PUBLIC_CONSENT_COOKIE_NAME: z.string().regex(/^[A-Za-z0-9_-]{1,40}$/).default(DEFAULT_CONSENT_COOKIE_NAME),
  NEXT_PUBLIC_CONSENT_COOKIE_DAYS: positive(DEFAULT_CONSENT_COOKIE_DAYS).pipe(z.number().max(MAX_COOKIE_DAYS)),
  // Attente maximale de l'inactivité du navigateur avant de charger les scènes 3D et les animations (voir config/scenes.ts).
  NEXT_PUBLIC_SCENE_IDLE_TIMEOUT_MS: positive(DEFAULT_SCENE_IDLE_TIMEOUT_MS),
  // Doivent correspondre à ANALYTICS_BUTTON_EVENT_NAME et ANALYTICS_BUTTON_PARAM de l'API.
  NEXT_PUBLIC_ANALYTICS_BUTTON_EVENT_NAME: eventName(DEFAULT_BUTTON_EVENT),
  NEXT_PUBLIC_ANALYTICS_BUTTON_PARAM: eventName(DEFAULT_BUTTON_PARAM),
  // Vides ⇒ aucun suivi d'erreurs : le SDK n'est même pas chargé.
  NEXT_PUBLIC_SENTRY_DSN: url.optional(),
  SENTRY_DSN: url.optional(),
  WEB_PORT: z.coerce.number().int().min(1).default(DEFAULT_PORT),
});

export function parseWebEnv(env: Record<string, string | undefined>) {
  const cleaned = Object.fromEntries(Object.entries(env).filter(([, value]) => value?.trim()));
  const parsed = schema.safeParse(cleaned);
  if (!parsed.success) {
    const problems = parsed.error.issues.map((issue) => `${String(issue.path[0])}: ${issue.message}`);
    throw new Error(`Configuration invalide :\n- ${problems.join('\n- ')}`);
  }
  const e = parsed.data;
  return {
    apiInternalUrl: e.API_INTERNAL_URL.replace(/[/]+$/, ''),
    apiTimeoutMs: e.API_TIMEOUT_MS,
    revalidateSecret: e.REVALIDATE_SECRET,
    revalidateSeconds: e.ISR_REVALIDATE_SECONDS,
    languagesRevalidateSeconds: e.LANGUAGES_REVALIDATE_SECONDS,
    siteUrl: e.NEXT_PUBLIC_SITE_URL,
    siteVerification: e.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
    defaultLocale: e.NEXT_PUBLIC_DEFAULT_LOCALE,
    localeDetection: e.NEXT_PUBLIC_LOCALE_DETECTION,
    localeCookie: { name: e.NEXT_PUBLIC_LOCALE_COOKIE_NAME, days: e.NEXT_PUBLIC_LOCALE_COOKIE_DAYS },
    mapsEmbedKey: e.NEXT_PUBLIC_MAPS_EMBED_API_KEY,
    mediaHost: e.NEXT_PUBLIC_API_MEDIA_HOST ?? new URL(e.API_INTERNAL_URL).host,
    analytics: {
      measurementId: e.NEXT_PUBLIC_GA4_MEASUREMENT_ID,
      gtmId: e.NEXT_PUBLIC_GTM_CONTAINER_ID,
      consentRequired: e.NEXT_PUBLIC_CONSENT_REQUIRED,
      cookie: { name: e.NEXT_PUBLIC_CONSENT_COOKIE_NAME, days: e.NEXT_PUBLIC_CONSENT_COOKIE_DAYS },
      buttonEvent: e.NEXT_PUBLIC_ANALYTICS_BUTTON_EVENT_NAME,
      buttonParam: e.NEXT_PUBLIC_ANALYTICS_BUTTON_PARAM,
    },
    sceneIdleTimeoutMs: e.NEXT_PUBLIC_SCENE_IDLE_TIMEOUT_MS,
    sentry: { publicDsn: e.NEXT_PUBLIC_SENTRY_DSN, dsn: e.SENTRY_DSN },
    port: e.WEB_PORT,
  };
}

export const webEnv = () => parseWebEnv(process.env);
