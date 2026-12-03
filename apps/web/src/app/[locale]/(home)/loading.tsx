'use client';

import { useTranslations } from 'next-intl';

export default function Loading() {
  const t = useTranslations('common');
  return (
    <main aria-busy="true">
      <p role="status">{t('loading')}</p>
    </main>
  );
}
