import { Card } from '@fjkm/ui';
import { useTranslations } from 'use-intl';
import styles from './App.module.css';

export function App() {
  const t = useTranslations('admin');
  return (
    <>
      <a className={styles.skip} href="#main">
        {t('skip')}
      </a>
      <main id="main" className={styles.main} tabIndex={-1}>
        <h1 className={styles.title}>{t('title')}</h1>
        <Card>
          <p>{t('building')}</p>
        </Card>
      </main>
    </>
  );
}
