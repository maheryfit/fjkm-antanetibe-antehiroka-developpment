'use client';

import { useId, useState } from 'react';
import styles from './MultiSelect.module.css';

export interface MultiSelectProps {
  label: string;
  searchLabel: string;
  options: { value: string; label: string }[];
  /** Valeurs choisies, dans l'ordre du choix : cocher ajoute à la suite. */
  value: string[];
  onChange: (value: string[]) => void;
}

/** Casse et accents ignorés, comme la recherche de l'API. */
const fold = (text: string) => text.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

export function MultiSelect({ label, searchLabel, options, value, onChange }: MultiSelectProps) {
  const [query, setQuery] = useState('');
  const searchId = useId();
  const shown = options.filter((option) => !query || fold(option.label).includes(fold(query)));
  const toggle = (id: string, checked: boolean) => onChange(checked ? [...value, id] : value.filter((item) => item !== id));

  return (
    <fieldset className={styles.group}>
      <legend className={styles.legend}>{label}</legend>
      <label className={styles.search} htmlFor={searchId}>
        {searchLabel}
      </label>
      <input id={searchId} className={styles.control} type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
      <ul className={styles.list}>
        {shown.map((option) => (
          <li key={option.value}>
            <label className={styles.item}>
              <input type="checkbox" className={styles.box} checked={value.includes(option.value)} onChange={(event) => toggle(option.value, event.target.checked)} />
              <span>{option.label}</span>
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  );
}
