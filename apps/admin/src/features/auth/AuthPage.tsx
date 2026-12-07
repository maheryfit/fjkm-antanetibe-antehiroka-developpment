import { Card } from '@fjkm/ui';
import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import styles from './auth.module.css';

/** Gabarit des pages sans session. */
export function AuthPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const t = useTranslations('common');
  return (
    <main className={styles.page}>
      <p className={styles.brand}>{t('appName')}</p>
      <Card>
        <div className={styles.content}>
          <h1 className={styles.title}>{title}</h1>
          {intro && <p className={styles.intro}>{intro}</p>}
          {children}
        </div>
      </Card>
    </main>
  );
}
