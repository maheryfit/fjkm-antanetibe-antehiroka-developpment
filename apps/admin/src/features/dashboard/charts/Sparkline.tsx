import type { ChartConfiguration } from 'chart.js';
import { ChartCanvas } from './ChartCanvas';
import { CHART } from '../../../config/charts';
import { motionOptions, seriesColor } from './theme';

/** Petite courbe d'une carte : sans axes ni légende, la série est donnée en texte. */
export function Sparkline({ label, values }: { label: string; values: (number | null)[] }) {
  const config: ChartConfiguration<'line'> = {
    type: 'line',
    data: { labels: values.map((_, index) => String(index + 1)), datasets: [{ data: values, borderColor: seriesColor(0), pointRadius: 0, borderWidth: CHART.lineWidth, tension: CHART.lineTension, fill: false }] },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { display: false }, y: { display: false, beginAtZero: true } }, plugins: { legend: { display: false } }, ...motionOptions() },
  };
  return <ChartCanvas config={config as ChartConfiguration} label={`${label} : ${values.map((value) => value ?? '–').join(', ')}`} />;
}
