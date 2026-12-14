import type { AnalyticsOverview } from '@fjkm/contracts';
import { Card } from '@fjkm/ui';
import { useId, type ReactNode } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { Sparkline } from './charts/Sparkline';
import styles from './dashboard.module.css';
import { useDuration } from './useDuration';
import { variation, type Variation } from './variation';

const MARKS = { up: '▲', down: '▼', flat: '■', none: '■' } as const;

interface CardProps {
  title: string;
  /** `null` : rien n'a été mesuré ce mois-là (ce n'est pas zéro). */
  value: number | null;
  prev: number | null;
  series: (number | null)[];
  /** Mise en forme d'une valeur ; par défaut un nombre. */
  render?: (value: number) => string;
  children?: ReactNode;
}

function Scorecard({ title, value, prev, series, render, children }: CardProps) {
  const t = useTranslations('admin.dashboard');
  const format = useFormatter();
  const id = useId();
  const show = render ?? ((amount: number) => format.number(amount));
  // Sans valeur du mois, aucune variation : « pas de donnée » n'est ni une hausse ni une baisse.
  const change: Variation | undefined = value === null ? undefined : prev === null ? { kind: 'none' } : variation(value, prev);
  // Icône et texte : l'évolution ne repose jamais sur la couleur seule.
  const text =
    change?.kind === 'up' || change?.kind === 'down'
      ? t(change.kind, { percent: format.number(change.ratio, { style: 'percent', maximumFractionDigits: 0 }) })
      : change?.kind === 'flat'
        ? t('flat')
        : t('noBaseline');
  return (
    <Card>
      <section aria-labelledby={id} className={styles.scorecard}>
        <h2 id={id} className={styles.cardTitle}>
          {title}
        </h2>
        <div className={styles.figureRow}>
          <p className={styles.value}>{value === null ? t('noMeasure') : show(value)}</p>
          <div className={styles.spark}>
            <Sparkline label={`${title}, ${t('series').toLowerCase()}`} values={series} />
          </div>
        </div>
        {change && (
          <div className={styles.compare}>
            <p className={`${styles.variation} ${styles[change.kind]}`}>
              <span aria-hidden="true">{MARKS[change.kind]} </span>
              {text}
            </p>
            {prev !== null && <p className={styles.muted}>{t('previous', { value: show(prev) })}</p>}
          </div>
        )}
        {children}
      </section>
    </Card>
  );
}

export function Scorecards({ data }: { data: AnalyticsOverview }) {
  const t = useTranslations('admin.dashboard');
  const format = useFormatter();
  const duration = useDuration();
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
      <Scorecard title={t('engagement')} {...data.engagement} render={duration}>
        <p className={styles.muted}>{t('engagementNote')}</p>
      </Scorecard>
    </div>
  );
}
