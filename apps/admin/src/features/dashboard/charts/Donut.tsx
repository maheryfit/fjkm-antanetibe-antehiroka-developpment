import type { ChartConfiguration } from 'chart.js';
import { useTranslations } from 'use-intl';
import { ChartFigure } from './ChartFigure';
import { motionOptions, otherColor, seriesColor, textColor } from './theme';

export interface DonutItem {
  label: string;
  value: number;
  /** Regroupement « autres » : couleur dédiée. */
  other?: boolean;
}

export function Donut({ label, items, valueLabel }: { label: string; items: DonutItem[]; valueLabel?: string }) {
  const t = useTranslations('admin.dashboard');
  let series = 0;
  const colors = items.map((item) => (item.other ? otherColor() : seriesColor(series++)));
  const config: ChartConfiguration<'doughnut'> = {
    type: 'doughnut',
    data: { labels: items.map((item) => item.label), datasets: [{ data: items.map((item) => item.value), backgroundColor: colors }] },
    options: { responsive: true, plugins: { legend: { position: 'bottom', labels: { color: textColor() } } }, ...motionOptions() },
  };
  return (
    <ChartFigure
      label={label}
      summary={items.map((item) => `${item.label} ${item.value}`).join(', ')}
      config={config as ChartConfiguration}
      columns={['', valueLabel ?? t('value')]}
      rows={items.map((item) => [item.label, item.value])}
    />
  );
}
