'use client';

import { Button } from '@fjkm/ui';
import { useTranslations } from 'next-intl';
import { SectionLinks } from '../../components/SectionLinks';
import { Link } from '../../i18n/navigation';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const common = useTranslations('common');
  const t = useTranslations('landing.errors');
  return (
    <main id="contenu">
      <h1>{common('error.title')}</h1>
      <p>{t('errorHint')}</p>
      <div>
        <Button onClick={reset}>{common('error.retry')}</Button>
      </div>
      <p>
        <Link href="/">{common('notFound.back')}</Link>
      </p>
      <nav aria-label={t('sectionsTitle')}>
        <SectionLinks />
      </nav>
    </main>
  );
}
