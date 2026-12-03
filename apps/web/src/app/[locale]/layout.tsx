import '@fjkm/design-tokens/tokens.css';
import '../globals.css';
import type { Metadata } from 'next';
import { Lora, Open_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider, hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { routing } from '../../i18n/routing';

// next/font héberge les polices avec le site : aucune requête vers un tiers à l'exécution.
const lora = Lora({ subsets: ['latin', 'latin-ext'], variable: '--font-lora', display: 'swap' });
const openSans = Open_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-open-sans', display: 'swap' });

interface LocaleProps {
  params: Promise<{ locale: string }>;
}

export const generateStaticParams = () => routing.locales.map((locale) => ({ locale }));

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: 'common' });
  return { title: t('appName') };
}

export default async function LocaleLayout({ children, params }: LocaleProps & { children: ReactNode }) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);

  return (
    // Le sens d'écriture viendra de la table languages (P3) ; les trois langues livrées vont de gauche à droite.
    <html lang={locale} dir="ltr" className={`${lora.variable} ${openSans.variable}`}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
