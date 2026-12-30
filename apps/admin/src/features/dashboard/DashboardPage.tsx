import { OTHER_COUNTRY_CODE, canDo, monthOf, type Month } from '@fjkm/contracts';
import { Card, Checkbox, Button, Skeleton, useToast } from '@fjkm/ui';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { adminEnv, DISPLAY_TIMEZONE } from '../../config/env';
import { Bars } from './charts/Bars';
import { DataTable } from './charts/ChartFigure';
import { Donut } from './charts/Donut';
import { Heatmap } from './charts/Heatmap';
import { PageTime } from './charts/PageTime';
import { CoverageCard } from './CoverageCard';
import styles from './dashboard.module.css';
import { FreshnessBadge } from './FreshnessBadge';
import { MonthPicker } from './MonthPicker';
import { Scorecards } from './Scorecards';
import { SyncButton } from './SyncButton';
import { ANALYTICS_KEY, useButtons, useCountries, useCoverage, useHeatmap, useMonthly, useOverview, usePageEngagement, useSyncStatus } from './useAnalytics';

const currentMonth = (): Month => monthOf(new Date(), DISPLAY_TIMEZONE);
const yearOf = (month: Month): number => Number(month.split('-')[0]);

function Panel({ id, title, wide, children }: { id: string; title: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <Card {...(wide && { className: styles.wide })}>
      <section aria-labelledby={id}>
        <h2 id={id} className={styles.cardTitle}>
          {title}
        </h2>
        {children}
      </section>
    </Card>
  );
}

/** Tableau de bord (BO-40 à BO-47) : tout vient de MySQL ; GA4 n'est jamais appelé à l'affichage. */
export function DashboardPage() {
  const t = useTranslations('admin.dashboard');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const toast = useToast();
  const queries = useQueryClient();
  const { me } = useAuth();
  const settings = adminEnv().analytics;

  const [month, setMonth] = useState<Month>(currentMonth);
  const thisYear = yearOf(currentMonth());
  const available = Array.from({ length: settings.yearsShown }, (_, index) => thisYear - settings.yearsShown + 1 + index);
  const [years, setYears] = useState<number[]>(() => available.slice(-settings.defaultYears));
  const [syncing, setSyncing] = useState<{ from: string | null } | null>(null);

  const status = useSyncStatus(syncing !== null);
  const overview = useOverview(month);
  const countries = useCountries(month);
  const heatmap = useHeatmap(month);
  const buttons = useButtons(month);
  const pageTime = usePageEngagement(month);
  const monthly = useMonthly(years);
  const coverage = useCoverage(canDo(me?.permissions, 'fiteny', 'view'));

  // Fin d'une synchronisation lancée d'ici : la tentative la plus récente a changé (réussie ou non).
  const attempt = status.data?.attemptedAt ?? null;
  useEffect(() => {
    if (!syncing || !status.data || attempt === syncing.from || attempt === null) return;
    setSyncing(null);
    toast({ text: status.data.status === 'failed' ? t('syncFailed', { code: status.data.error ?? '' }) : t('syncDone') });
    void queries.invalidateQueries({ queryKey: ANALYTICS_KEY });
  }, [attempt, syncing, status.data]);

  const failure = [overview, countries, heatmap, buttons, pageTime, monthly, coverage].find((query) => query.error)?.error;
  const retry = () => void queries.invalidateQueries({ queryKey: ANALYTICS_KEY });
  const toggleYear = (year: number, on: boolean) => setYears((current) => (on ? [...current, year] : current.filter((value) => value !== year)).sort((a, b) => a - b));

  return (
    <div className={styles.page}>
      <div className={styles.toolbar}>
        <MonthPicker value={month} onChange={setMonth} />
        {canDo(me?.permissions, 'dashboard', 'edit') && <SyncButton syncing={syncing !== null} ready={status.data !== undefined} onStarted={() => setSyncing({ from: attempt })} />}
      </div>
      {status.data && <FreshnessBadge status={status.data} />}
      {failure !== undefined && (
        <div role="alert" className={styles.error}>
          <p>{errorText(failure)}</p>
          <Button onClick={retry}>{common('error.retry')}</Button>
        </div>
      )}
      {overview.isPending ? <Skeleton variant="cards" label={common('loading')} /> : overview.data && <Scorecards data={overview.data} />}
      <div className={styles.grid}>
        <Panel id="countries-title" title={t('countries')}>
          <Donut
            label={t('countries')}
            items={(countries.data ?? []).map((row) => (row.code === OTHER_COUNTRY_CODE ? { label: t('other'), value: row.visits, other: true } : { label: row.name, value: row.visits }))}
          />
        </Panel>
        <Panel id="heatmap-title" title={t('heatmap')}>
          <Heatmap label={t('heatmap')} rows={heatmap.data ?? []} />
        </Panel>
        <Panel id="page-time-title" title={t('pageTime')}>
          <PageTime label={t('pageTime')} rows={pageTime.data ?? []} />
        </Panel>
        <Panel id="monthly-title" title={t('monthly')} wide>
          <details className={styles.years}>
            <summary>
              {t('years')} : <strong>{years.join(', ')}</strong>
            </summary>
            <fieldset>
              <legend>{t('years')}</legend>
              {available.map((year) => (
                <Checkbox key={year} label={String(year)} checked={years.includes(year)} onChange={(on) => toggleYear(year, on)} />
              ))}
            </fieldset>
          </details>
          <Bars label={t('monthly')} years={monthly.data?.years ?? []} values={monthly.data?.values ?? {}} />
        </Panel>
        <Panel id="buttons-title" title={t('buttons')}>
          {(buttons.data ?? []).length === 0 ? (
            <p className={styles.muted}>{t('noData')}</p>
          ) : (
            <DataTable label={t('buttons')} columns={['', t('value')]} rows={(buttons.data ?? []).map((row) => [row.label, row.clicks])} />
          )}
        </Panel>
        {coverage.data && <CoverageCard rows={coverage.data} />}
      </div>
    </div>
  );
}
