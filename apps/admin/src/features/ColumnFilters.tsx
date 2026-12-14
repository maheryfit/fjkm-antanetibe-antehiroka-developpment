import { Button, Field, Select } from '@fjkm/ui';
import { useTranslations } from 'use-intl';
import styles from './manage.module.css';

/** Un filtre de colonne : `param` est le paramètre d'API, `label` le texte affiché. */
export type FilterSpec =
  | { param: string; label: string; type?: 'text' | 'number' | 'year' | 'date' }
  | { param: string; label: string; type: 'select'; options: { value: string; label: string }[] };

export type FilterValues = Record<string, string>;

/** Une saisie incomplète (année ou numéro) n'est pas envoyée : l'API la refuserait à chaque frappe. */
const COMPLETE: Partial<Record<string, RegExp>> = { year: /^[0-9]{4}$/, number: /^[1-9][0-9]{0,2}$/ };

/** Paramètres à envoyer : les filtres remplis de l'écran. */
export function filled(specs: FilterSpec[], values: FilterValues): FilterValues {
  return Object.fromEntries(
    specs.flatMap(({ param, type = 'text' }) => {
      const value = values[param] ?? '';
      return value && (COMPLETE[type]?.test(value) ?? true) ? [[param, value]] : [];
    }),
  );
}

interface Props {
  specs: FilterSpec[];
  values: FilterValues;
  onChange: (param: string, value: string) => void;
  onReset: () => void;
}

/** Une saisie par colonne filtrable, sous la barre de recherche. */
export function ColumnFilters({ specs, values, onChange, onReset }: Props) {
  const t = useTranslations('admin.filters');
  return (
    <fieldset className={styles.filters}>
      <legend>{t('title')}</legend>
      {specs.map((spec) =>
        spec.type === 'select' ? (
          <Select
            key={spec.param}
            label={spec.label}
            value={values[spec.param] ?? ''}
            onChange={(value) => onChange(spec.param, value)}
            options={[{ value: '', label: t('all') }, ...spec.options]}
          />
        ) : (
          <Field
            key={spec.param}
            label={spec.label}
            type={spec.type === 'date' ? 'date' : 'text'}
            {...((spec.type === 'year' || spec.type === 'number') && { inputMode: 'numeric' as const })}
            value={values[spec.param] ?? ''}
            onChange={(value) => onChange(spec.param, value)}
          />
        ),
      )}
      {Object.values(values).some(Boolean) && (
        <Button variant="ghost" size="sm" onClick={onReset}>
          {t('reset')}
        </Button>
      )}
    </fieldset>
  );
}
