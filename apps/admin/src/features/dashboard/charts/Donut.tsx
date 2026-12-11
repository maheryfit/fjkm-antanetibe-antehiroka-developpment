import type { ChartConfiguration } from 'chart.js';
import type { CSSProperties } from 'react';
import { useFormatter, useTranslations } from 'use-intl';
import { ChartFigure } from './ChartFigure';
import styles from './charts.module.css';
import { motionOptions, otherColor, seriesColor } from './theme';

export interface DonutItem {
  label: string;
  value: number;
  /** Regroupement « autres » : couleur dédiée. */
  other?: boolean;
}

export function Donut({ label, items, valueLabel }: { label: string; items: DonutItem[]; valueLabel?: string }) {
  const t = useTranslations('admin.dashboard');
  const format = useFormatter();
  const total = items.reduce((sum, item) => sum + item.value, 0);
  let series = 0;
  const colors = items.map((item) => (item.other ? otherColor() : seriesColor(series++)));
  const config: ChartConfiguration<'pie'> = {
    type: 'pie',
    data: { labels: items.map((item) => item.label), datasets: [{ data: items.map((item) => item.value), backgroundColor: colors }] },
    options: { responsive: true, plugins: { legend: { display: false } }, ...motionOptions() },
  };
  return (
    <div className={styles.pie}>
    <ChartFigure
      label={label}
      summary={items.map((item) => `${item.label} ${item.value}`).join(', ')}
      config={config as ChartConfiguration}
      columns={['', valueLabel ?? t('value')]}
      rows={items.map((item) => [item.label, item.value])}
    />
    {total > 0 && (
      <ul className={styles.legend}>
        {items.map((item, index) => (
          <li key={item.label}>
            <i aria-hidden="true" style={{ '--swatch': colors[index] } as CSSProperties} />
            <span>{item.label}</span>
            <span className={styles.count}>{format.number(item.value)}</span>
            <strong>{format.number(item.value / total, { style: 'percent', maximumFractionDigits: 1 })}</strong>
          </li>
        ))}
      </ul>
    )}
    </div>
  );
}
