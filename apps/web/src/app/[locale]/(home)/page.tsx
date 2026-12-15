import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { HomeView } from '../../../features/home';
import { readSite } from '../../../features/site';
import { load } from '../../../lib/load';
import { pageMetadata } from '../../../lib/page-metadata';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const { meta } = await load(() => readSite(locale));
  const t = await getTranslations({ locale, namespace: 'common' });
  const seo = await getTranslations({ locale, namespace: 'landing.seo' });
  // Le titre de l'accueil dit ce qu'est le site (nom et nature), sans le suffixe des autres pages.
  return { ...(await pageMetadata(locale, '/', t('appName'), meta)), title: { absolute: seo('homeTitle') } };
}

export default async function HomePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <HomeView locale={locale} />;
}
