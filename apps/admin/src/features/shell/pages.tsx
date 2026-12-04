import { Card } from '@fjkm/ui';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { useTranslations } from 'use-intl';
import { Guard } from '../../auth/guard';
import type { Section } from './menu';
import styles from './shell.module.css';

function Notice({ title, text }: { title: string; text: string }) {
  const t = useTranslations('admin.forbidden');
  return (
    <>
      <h1 className={styles.title}>{title}</h1>
      <Card>
        <p>{text}</p>
        <Link to="/">{t('home')}</Link>
      </Card>
    </>
  );
}

export function NotFoundPage() {
  const t = useTranslations('common.notFound');
  return <Notice title={t('title')} text={t('title')} />;
}

/** Page d'une section : refus explicite sans le droit ; sans écran, elle annonce qu'il arrive. */
export function SectionPage({ section, children }: { section: Section; children?: ReactNode }) {
  const t = useTranslations('admin');
  return (
    <Guard permission={section.permission} forbidden={<Notice title={t('forbidden.title')} text={t('forbidden.text')} />}>
      <h1 className={styles.title}>{t(`nav.${section.label}`)}</h1>
      {children ?? (
        <Card>
          <p>{t('building')}</p>
        </Card>
      )}
    </Guard>
  );
}
