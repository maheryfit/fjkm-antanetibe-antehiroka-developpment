import type { ChartConfiguration } from 'chart.js';
import { useLocale, useTranslations } from 'use-intl';
import { ChartFigure } from './ChartFigure';
import { motionOptions, seriesColor, textColor } from './theme';

const MONTHS = 12;

/** Une série par année, couleur stable d'une année à l'autre (filtrer les autres ne la change pas). */
export function Bars({ label, years, values }: { label: string; years: number[]; values: Record<string, number[]> }) {
  const t = useTranslations('admin.dashboard');
  const locale = useLocale();
  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' });
  const months = Array.from({ length: MONTHS }, (_, index) => month.format(new Date(Date.UTC(2000, index, 1))));
  const config: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: { labels: months, datasets: years.map((year) => ({ label: String(year), data: values[String(year)] ?? [], backgroundColor: seriesColor(year) })) },
    options: {
      responsive: true,
      scales: { x: { ticks: { color: textColor() } }, y: { beginAtZero: true, ticks: { color: textColor(), precision: 0 } } },
      plugins: { legend: { labels: { color: textColor() } } },
      ...motionOptions(),
    },
  };
  return (
    <ChartFigure
      label={label}
      summary={years.map((year) => `${year} : ${(values[String(year)] ?? []).reduce((total, value) => total + value, 0)}`).join(', ')}
      config={config as ChartConfiguration}
      columns={[t('month'), ...years.map(String)]}
      rows={years.length === 0 ? [] : months.map((name, index) => [name, ...years.map((year) => values[String(year)]?.[index] ?? 0)])}
    />
  );
}
