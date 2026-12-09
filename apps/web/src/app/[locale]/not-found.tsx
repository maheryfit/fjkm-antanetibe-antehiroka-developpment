'use client';

import { useTranslations } from 'next-intl';
import { SectionLinks } from '../../components/SectionLinks';
import { Link } from '../../i18n/navigation';

export default function NotFound() {
  const common = useTranslations('common.notFound');
  const t = useTranslations('landing.errors');
  return (
    <main id="contenu">
      <h1>{common('title')}</h1>
      <p>{t('notFoundHint')}</p>
      <p>
        <Link href="/">{common('back')}</Link>
      </p>
      <nav aria-label={t('sectionsTitle')}>
        <SectionLinks />
      </nav>
    </main>
  );
}
