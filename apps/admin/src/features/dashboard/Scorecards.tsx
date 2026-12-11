import type { AnalyticsOverview } from '@fjkm/contracts';
import { Card } from '@fjkm/ui';
import { useId, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { Sparkline } from './charts/Sparkline';
import styles from './dashboard.module.css';
import { variation } from './variation';

const MARKS = { up: '▲', down: '▼', flat: '■', none: '■' } as const;

interface CardProps {
  title: string;
  value: number;
  prev: number;
  series: number[];
  children?: ReactNode;
}

function Scorecard({ title, value, prev, series, children }: CardProps) {
  const t = useTranslations('admin.dashboard');
  const format = useFormatter();
  const id = useId();
  const change = variation(value, prev);
  // Icône et texte : l'évolution ne repose jamais sur la couleur seule.
  const text =
    change.kind === 'up' || change.kind === 'down'
      ? t(change.kind, { percent: format.number(change.ratio, { style: 'percent', maximumFractionDigits: 0 }) })
      : change.kind === 'flat'
        ? t('flat')
        : t('noBaseline');
  return (
    <Card>
      <section aria-labelledby={id} className={styles.scorecard}>
        <h2 id={id} className={styles.cardTitle}>
          {title}
        </h2>
        <div className={styles.figureRow}>
          <p className={styles.value}>{format.number(value)}</p>
          <div className={styles.spark}>
            <Sparkline label={`${title}, ${t('series').toLowerCase()}`} values={series} />
          </div>
        </div>
        <div className={styles.compare}>
          <p className={`${styles.variation} ${styles[change.kind]}`}>
            <span aria-hidden="true">{MARKS[change.kind]} </span>
            {text}
          </p>
          <p className={styles.muted}>{t('previous', { value: format.number(prev) })}</p>
        </div>
        {children}
      </section>
    </Card>
  );
}

export function Scorecards({ data }: { data: AnalyticsOverview }) {
  const t = useTranslations('admin.dashboard');
  const format = useFormatter();
  return (
    <div className={styles.scorecards}>
      <Scorecard title={t('visitors')} {...data.visitors} />
      <Scorecard title={t('actions')} {...data.actions}>
        <p className={styles.muted}>{t('perVisitor', { value: format.number(data.actions.perVisitor, { maximumFractionDigits: 2 }) })}</p>
        <h3 className={styles.subTitle}>{t('topButtons')}</h3>
        {data.actions.top.length === 0 ? (
          <p className={styles.muted}>{t('noData')}</p>
        ) : (
          <ol className={styles.top}>
            {data.actions.top.map((button) => (
              <li key={button.id}>
                <span>{button.label}</span> <strong>{format.number(button.clicks)}</strong>
              </li>
            ))}
          </ol>
        )}
      </Scorecard>
      <Scorecard title={t('incidents')} {...data.incidents} />
    </div>
  );
}
