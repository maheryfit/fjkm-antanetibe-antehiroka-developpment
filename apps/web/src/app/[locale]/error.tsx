'use client';

import { Button } from '@fjkm/ui';
import { useTranslations } from 'next-intl';

export default function ErrorPage({ reset }: { reset: () => void }) {
  const t = useTranslations('common.error');
  return (
    <main>
      <h1>{t('title')}</h1>
      <div>
        <Button onClick={reset}>{t('retry')}</Button>
      </div>
    </main>
  );
}
