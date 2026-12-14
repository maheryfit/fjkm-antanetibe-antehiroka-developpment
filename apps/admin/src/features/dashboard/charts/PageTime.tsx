import type { PageEngagementRow } from '@fjkm/contracts';
import type { ChartConfiguration } from 'chart.js';
import { useTranslations } from 'use-intl';
import { useDuration } from '../useDuration';
import { ChartFigure } from './ChartFigure';
import { gridColor, motionOptions, seriesColor, textColor } from './theme';

const BAR_RADIUS = 4;
const ASPECT_RATIO = 1.6;
/** Pages décrites en texte aux lecteurs d'écran, à la place du dessin (le tableau donne le reste). */
const SUMMARY_PAGES = 3;

/** Temps moyen passé sur chaque page : barres horizontales, la page la plus longue en haut, et le même contenu en tableau. */
export function PageTime({ label, rows }: { label: string; rows: PageEngagementRow[] }) {
  const t = useTranslations('admin.dashboard');
  const duration = useDuration();
  const config: ChartConfiguration<'bar'> = {
    type: 'bar',
    data: { labels: rows.map((row) => row.name), datasets: [{ label, data: rows.map((row) => row.seconds), backgroundColor: seriesColor(0), borderRadius: BAR_RADIUS }] },
    options: {
      indexAxis: 'y',
      responsive: true,
      aspectRatio: ASPECT_RATIO,
      scales: {
        x: { beginAtZero: true, grid: { color: gridColor() }, ticks: { color: textColor(), precision: 0 } },
        y: { grid: { display: false }, ticks: { color: textColor() } },
      },
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (item) => duration(Number(item.raw)) } } },
      ...motionOptions(),
    },
  };
  return (
    <ChartFigure
      label={label}
      summary={rows.slice(0, SUMMARY_PAGES).map((row) => `${row.name} : ${duration(row.seconds)}`).join(', ')}
      config={config as ChartConfiguration}
      columns={[t('page'), t('averageTime')]}
      rows={rows.map((row) => [row.name, duration(row.seconds)])}
    />
  );
}
