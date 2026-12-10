import { PERCENT } from '@fjkm/contracts';
import type { CSSProperties } from 'react';
import { useLocale, useTranslations } from 'use-intl';
import { weekdayNames } from '../../../config/charts';
import styles from './charts.module.css';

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
  const heads = weekdayNames(locale);
  const all = rows.flatMap((row) => row.days);
  const max = Math.max(0, ...all);
  const min = Math.min(...all);
  const weight = (value: number) => (max > 0 ? Math.round((value / max) * PERCENT) / PERCENT : 0);
  return (
    <div className={styles.scroll} role="region" aria-label={label} tabIndex={0}>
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
      <p className={styles.scale}>
        <span>{min}</span>
        <i aria-hidden="true" />
        <span>{max}</span>
      </p>
    </div>
  );
}
