import type { ChartConfiguration } from 'chart.js';
import { useState } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import { monthNames } from '../../../config/charts';
import { ChartFigure } from './ChartFigure';
import styles from './charts.module.css';
import { gridColor, motionOptions, seriesColor, textColor } from './theme';

const BAR_RADIUS = 4;
const ASPECT_RATIO = 3.5;

/** Une série par année, couleur stable d'une année à l'autre (filtrer les autres ne la change pas). */
export function Bars({ label, years, values }: { label: string; years: number[]; values: Record<string, number[]> }) {
  const t = useTranslations('admin.dashboard');
  const locale = useLocale();
  const months = monthNames(locale);
  const [yearly, setYearly] = useState(false);
  const sum = (year: number) => (values[String(year)] ?? []).reduce((total, value) => total + value, 0);
  const config: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: yearly
      ? { labels: years.map(String), datasets: [{ label, data: years.map(sum), backgroundColor: years.map(seriesColor), borderRadius: BAR_RADIUS }] }
      : { labels: months, datasets: years.map((year) => ({ label: String(year), data: values[String(year)] ?? [], backgroundColor: seriesColor(year), borderRadius: BAR_RADIUS })) },
    options: {
      responsive: true,
      // Wide card: a low chart, as in the prototype.
      aspectRatio: ASPECT_RATIO,
      scales: { x: { grid: { display: false }, ticks: { color: textColor() } }, y: { beginAtZero: true, grid: { color: gridColor() }, ticks: { color: textColor(), precision: 0 } } },
      plugins: { legend: { display: !yearly, position: 'top', align: 'start', labels: { color: textColor(), usePointStyle: true, pointStyle: 'rectRounded' } } },
      ...motionOptions(),
    },
  };
  return (
    <>
      <div className={styles.segment}>
        {([false, true] as const).map((byYear) => (
          <button key={String(byYear)} type="button" aria-pressed={yearly === byYear} onClick={() => setYearly(byYear)}>
            {byYear ? t('yearly') : t('byMonth')}
          </button>
        ))}
      </div>
      <ChartFigure
        label={label}
        summary={years.map((year) => `${year} : ${sum(year)}`).join(', ')}
        config={config as ChartConfiguration}
        columns={yearly ? [t('year'), t('value')] : [t('month'), ...years.map(String)]}
        rows={
          years.length === 0
            ? []
            : yearly
              ? years.map((year) => [String(year), sum(year)])
              : months.map((name, index) => [name, ...years.map((year) => values[String(year)]?.[index] ?? 0)])
        }
      />
    </>
  );
}
