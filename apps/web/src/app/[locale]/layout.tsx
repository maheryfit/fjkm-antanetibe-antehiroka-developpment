import '@fjkm/design-tokens/tokens.css';
import '../globals.css';
import type { Metadata } from 'next';
import { Lora, Open_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { SiteFooter } from '../../components/SiteFooter';
import { SiteHeader } from '../../components/SiteHeader';
import { SkipLink } from '../../components/SkipLink';
import { readSite } from '../../features/site';
import { webEnv } from '../../config/env';
import { siteLocales } from '../../lib/locales';
import { RouteLoader } from '../../motion/RouteLoader';

// next/font héberge les polices avec le site : aucune requête vers un tiers à l'exécution.
const lora = Lora({ subsets: ['latin', 'latin-ext'], variable: '--font-lora', display: 'swap' });
const openSans = Open_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-open-sans', display: 'swap' });

interface LocaleProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params;
  if (!(await siteLocales()).languages.some(({ code }) => code === locale)) return {};
  const t = await getTranslations({ locale, namespace: 'common' });
  return { title: { default: t('appName'), template: `%s · ${t('appName')}` }, metadataBase: new URL(webEnv().siteUrl) };
}

/** Verset d'envoi du pied de page ; le site reste affichable quand l'API ne répond pas. */
async function loadSendoff(locale: string) {
  try {
    const { data, meta } = await readSite(locale);
    return { sendoff: data.profile.sendoff, lang: meta.locale };
  } catch {
    return null;
  }
}

export default async function LocaleLayout({ children, params }: LocaleProps & { children: ReactNode }) {
  // Chaque page est rendue à la requête : le nonce de la CSP (proxy.ts) change à chaque fois, un HTML figé ne le
  // porterait pas. Les lectures de l'API restent en cache et suivent leurs étiquettes. Les langues viennent de la table.
  await connection();
  const { locale } = await params;
  const { languages } = await siteLocales();
  const language = languages.find(({ code }) => code === locale);
  if (!language) notFound();
  setRequestLocale(locale);
  const common = await getTranslations({ locale, namespace: 'common' });
  const site = await loadSendoff(locale);

  return (
    <html lang={locale} dir={language.direction} className={`${lora.variable} ${openSans.variable}`}>
      <body>
        <NextIntlClientProvider>
          <RouteLoader />
          <SkipLink />
          <SiteHeader languages={languages} />
          {children}
          <SiteFooter name={common('appName')} {...(site && { sendoff: site.sendoff, sendoffLang: site.lang })} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
