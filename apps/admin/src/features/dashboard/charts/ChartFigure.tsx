import type { ChartConfiguration } from 'chart.js';
import { useState } from 'react';
import { useTranslations } from 'use-intl';
import { ChartCanvas } from './ChartCanvas';
import styles from './charts.module.css';

interface Props {
  label: string;
  /** Phrase lue aux lecteurs d'écran à la place du dessin. */
  summary: string;
  config: ChartConfiguration;
  /** Tableau équivalent : en-têtes puis lignes (la première colonne nomme la ligne). */
  columns: string[];
  rows: (string | number)[][];
}

/** Graphique + son alternative tableau (AGENTS §4.5) : un bouton passe de l'un à l'autre. */
export function ChartFigure({ label, summary, config, columns, rows }: Props) {
  const t = useTranslations('admin.dashboard');
  const [asTable, setAsTable] = useState(false);
  if (rows.length === 0) return <p className={styles.empty}>{t('noData')}</p>;
  return (
    <figure className={styles.figure}>
      <div className={styles.segment}>
        {([false, true] as const).map((table) => (
          <button key={String(table)} type="button" aria-pressed={asTable === table} onClick={() => setAsTable(table)}>
            {table ? t('showTable') : t('showChart')}
          </button>
        ))}
      </div>
      {asTable ? <DataTable label={label} columns={columns} rows={rows} /> : <ChartCanvas config={config} label={`${label} : ${summary}`} />}
    </figure>
  );
}

export function DataTable({ label, columns, rows }: { label: string; columns: string[]; rows: (string | number)[][] }) {
  return (
    <table className={styles.table} aria-label={label}>
      <thead>
        <tr>
          {columns.map((column, index) => (
            <th key={index} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr key={index}>
            {row.map((cell, at) => (
              <td key={at}>{cell}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
