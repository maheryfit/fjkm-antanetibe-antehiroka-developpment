import '@fjkm/design-tokens/tokens.css';
import '../globals.css';
import '../site.css';
import type { Metadata } from 'next';
import { Lora, Open_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import { headers } from 'next/headers';
import { connection } from 'next/server';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { Analytics } from '../../consent/Analytics';
import { ConsentBanner } from '../../consent/ConsentBanner';
import { ConsentProvider } from '../../consent/ConsentProvider';
import { ManageConsent } from '../../consent/ManageConsent';
import { parseChoice } from '../../consent/storage';
import { WebVitals } from '../../consent/WebVitals';
import { SiteFooter } from '../../components/SiteFooter';
import { SiteHeader } from '../../components/SiteHeader';
import { SkipLink } from '../../components/SkipLink';
import { readSite } from '../../features/site';
import { webEnv } from '../../config/env';
import { siteLocales } from '../../lib/locales';
import { untilNow } from '../../lib/period';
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
  const { siteUrl, siteVerification } = webEnv();
  return { title: { default: t('appName'), template: `%s · ${t('appName')}` }, metadataBase: new URL(siteUrl), ...(siteVerification && { verification: { google: siteVerification } }) };
}

/** Verset d'envoi du pied de page ; le site reste affichable quand l'API ne répond pas. */
async function loadSendoff(locale: string) {
  try {
    const { data, meta } = await readSite(locale);
    const { sendoff, years, place } = data.profile;
    return { sendoff, about: `${untilNow(years, new Date())} · ${place}`, thanks: data.narrative.jubilee.thanks, lang: meta.locale };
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
  const { analytics } = webEnv();
  const requestHeaders = await headers();
  const nonce = requestHeaders.get('x-nonce') ?? undefined;
  const measured = Boolean(analytics.measurementId || analytics.gtmId);
  // Le choix de mesure est lu ici : le bandeau part dans le HTML et n'attend plus l'hydratation (LCP).
  const consentChoice = parseChoice(requestHeaders.get('cookie') ?? '', analytics.cookie.name);

  return (
    <html lang={locale} dir={language.direction} className={`js ${lora.variable} ${openSans.variable}`}>
      <body>
        <NextIntlClientProvider>
          <ConsentProvider enabled={measured} consentRequired={analytics.consentRequired} cookie={analytics.cookie} initialChoice={consentChoice}>
            {measured && (
              <>
                <Analytics measurementId={analytics.measurementId} gtmId={analytics.gtmId} nonce={nonce} buttonEvent={analytics.buttonEvent} buttonParam={analytics.buttonParam} />
                <WebVitals />
              </>
            )}
            <RouteLoader />
            <SkipLink />
            <SiteHeader languages={languages} />
            {children}
            <SiteFooter name={common('appName')} {...(site && { sendoff: site.sendoff, sendoffLang: site.lang, about: site.about, thanks: site.thanks })}>
              <ManageConsent />
            </SiteFooter>
            <ConsentBanner />
          </ConsentProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
