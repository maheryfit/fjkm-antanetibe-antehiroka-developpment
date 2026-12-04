import type { ReactNode } from 'react';
import styles from './ResponsiveTable.module.css';

export interface Column<T> {
  key: string;
  header: string;
  cell: (row: T) => ReactNode;
  /** Champ de tri accepté par l'API ; sans lui, la colonne ne se trie pas. */
  sortKey?: string;
}

export interface ResponsiveTableProps<T> {
  caption: string;
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  sort?: string;
  onSort?: (sort: string) => void;
}

/** Tableau sur grand écran, une carte par ligne sur petit écran (DESIGN.md §3.6). */
export function ResponsiveTable<T>({ caption, columns, rows, rowKey, sort, onSort }: ResponsiveTableProps<T>) {
  const direction = (key: string | undefined) =>
    key === undefined ? undefined : sort === key ? 'ascending' : sort === `-${key}` ? 'descending' : 'none';
  return (
    <table className={styles.table}>
      <caption className={styles.caption}>{caption}</caption>
      <thead>
        <tr>
          {columns.map(({ key, header, sortKey }) => (
            <th key={key} scope="col" aria-sort={direction(sortKey)}>
              {sortKey && onSort ? (
                <button type="button" className={styles.sort} onClick={() => onSort(sort === sortKey ? `-${sortKey}` : sortKey)}>
                  {header}
                </button>
              ) : (
                header
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={rowKey(row)}>
            {columns.map((column) => (
              <td key={column.key} data-label={column.header}>
                {column.cell(row)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
