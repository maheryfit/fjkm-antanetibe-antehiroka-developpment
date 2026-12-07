import '@fjkm/design-tokens/tokens.css';
import '../globals.css';
import type { Metadata } from 'next';
import { Lora, Open_Sans } from 'next/font/google';
import { notFound } from 'next/navigation';
import { NextIntlClientProvider } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { siteLocales } from '../../lib/locales';

// next/font héberge les polices avec le site : aucune requête vers un tiers à l'exécution.
const lora = Lora({ subsets: ['latin', 'latin-ext'], variable: '--font-lora', display: 'swap' });
const openSans = Open_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-open-sans', display: 'swap' });

interface LocaleProps {
  params: Promise<{ locale: string }>;
}

// Les langues viennent de la table `languages` (GET /public/languages), pas d'une liste écrite ici.
export const generateStaticParams = async () => (await siteLocales()).languages.map(({ code }) => ({ locale: code }));

export async function generateMetadata({ params }: LocaleProps): Promise<Metadata> {
  const { locale } = await params;
  if (!(await siteLocales()).languages.some(({ code }) => code === locale)) return {};
  const t = await getTranslations({ locale, namespace: 'common' });
  return { title: t('appName') };
}

export default async function LocaleLayout({ children, params }: LocaleProps & { children: ReactNode }) {
  const { locale } = await params;
  const language = (await siteLocales()).languages.find(({ code }) => code === locale);
  if (!language) notFound();
  setRequestLocale(locale);

  return (
    <html lang={locale} dir={language.direction} className={`${lora.variable} ${openSans.variable}`}>
      <body>
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
