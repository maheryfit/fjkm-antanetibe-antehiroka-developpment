import { UI_LOCALES } from '@fjkm/i18n';
import { z } from 'zod';

const DEFAULT_PORT = 3000;
const DEFAULT_REVALIDATE_SECONDS = 300;
const DEFAULT_API_TIMEOUT_MS = 5000;
const DEFAULT_COOKIE_NAME = 'fjkm_locale';
const DEFAULT_COOKIE_DAYS = 365;
const MAX_COOKIE_DAYS = 400;

const url = z.url({ protocol: /^https?$/ });
const flag = (fallback: 'true' | 'false') => z.enum(['true', 'false']).default(fallback).transform((value) => value === 'true');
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
    defaultLocale: e.NEXT_PUBLIC_DEFAULT_LOCALE,
    localeDetection: e.NEXT_PUBLIC_LOCALE_DETECTION,
    localeCookie: { name: e.NEXT_PUBLIC_LOCALE_COOKIE_NAME, days: e.NEXT_PUBLIC_LOCALE_COOKIE_DAYS },
    mapsEmbedKey: e.NEXT_PUBLIC_MAPS_EMBED_API_KEY,
    mediaHost: e.NEXT_PUBLIC_API_MEDIA_HOST ?? new URL(e.API_INTERNAL_URL).host,
    port: e.WEB_PORT,
  };
}

export const webEnv = () => parseWebEnv(process.env);
