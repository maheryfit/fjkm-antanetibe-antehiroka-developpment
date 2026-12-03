import { Card } from '@fjkm/ui';
import { hasLocale } from 'next-intl';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { routing } from '../../../i18n/routing';

export default async function HomePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (hasLocale(routing.locales, locale)) setRequestLocale(locale);
  const common = await getTranslations('common');
  const home = await getTranslations('landing.home');

  return (
    <main>
      <h1>{common('appName')}</h1>
      <Card>
        <p>{home('jubilee')}</p>
      </Card>
    </main>
  );
}
