import { PUBLIC_PATHS } from '@fjkm/contracts';
import type { Metadata } from 'next';
import { pageMetadata } from '../../../../lib/page-metadata';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import styles from '../../../../components/Blocks.module.css';
import { PlaceView, readMainPlace } from '../../../../features/place';

interface Props {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  const { meta } = await readMainPlace(locale);
  return pageMetadata(locale, PUBLIC_PATHS.place, t('toerana'), meta);
}

export default async function PlacePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'landing.nav' });
  return (
    <main id="contenu" className={styles.page}>
      <h1>{t('toerana')}</h1>
      <PlaceView locale={locale} />
    </main>
  );
}
