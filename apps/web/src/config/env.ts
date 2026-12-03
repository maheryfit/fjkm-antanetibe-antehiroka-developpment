import { UI_LOCALES } from '@fjkm/i18n';
import { z } from 'zod';

const DEFAULT_PORT = 3000;
const url = z.url({ protocol: /^https?$/ });

const schema = z.object({
  API_INTERNAL_URL: url,
  REVALIDATE_SECRET: z.string().min(1),
  NEXT_PUBLIC_SITE_URL: url,
  NEXT_PUBLIC_DEFAULT_LOCALE: z.enum(UI_LOCALES),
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
    apiInternalUrl: e.API_INTERNAL_URL,
    revalidateSecret: e.REVALIDATE_SECRET,
    siteUrl: e.NEXT_PUBLIC_SITE_URL,
    defaultLocale: e.NEXT_PUBLIC_DEFAULT_LOCALE,
    port: e.WEB_PORT,
  };
}

export const webEnv = () => parseWebEnv(process.env);
