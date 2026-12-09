import type { CSSProperties } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import styles from './charts.module.css';

const WEEK = 7;
const MONDAY = 1; // 1er janvier 2024 : un lundi.
const PRECISION = 100;

export interface HeatmapRow {
  name: string;
  /** Lundi → dimanche. */
  days: number[];
}

/**
 * Pages × jours de la semaine. Chart.js n'a pas de carte de chaleur : c'est un tableau dont la teinte suit un jeton,
 * et chaque case imprime sa valeur (jamais la couleur seule).
 */
export function Heatmap({ label, rows }: { label: string; rows: HeatmapRow[] }) {
  const t = useTranslations('admin.dashboard');
  const locale = useLocale();
  if (rows.length === 0) return <p className={styles.empty}>{t('noData')}</p>;
  const day = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' });
  const heads = Array.from({ length: WEEK }, (_, index) => day.format(new Date(Date.UTC(2024, 0, MONDAY + index))));
  const max = Math.max(0, ...rows.flatMap((row) => row.days));
  const weight = (value: number) => (max > 0 ? Math.round((value / max) * PRECISION) / PRECISION : 0);
  return (
    <table className={styles.heatmap} aria-label={label}>
      <thead>
        <tr>
          <th scope="col">{t('day')}</th>
          {heads.map((head) => (
            <th key={head} scope="col">
              {head}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.name}>
            <th scope="row">{row.name}</th>
            {row.days.map((value, index) => (
              <td key={index} className={styles.cell} style={{ '--weight': weight(value) } as CSSProperties}>
                {value}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
