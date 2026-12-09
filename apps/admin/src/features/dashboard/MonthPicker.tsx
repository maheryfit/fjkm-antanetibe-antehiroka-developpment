import { monthSchema, type Month } from '@fjkm/contracts';
import { useTranslations } from 'use-intl';
import styles from './dashboard.module.css';

/** Mois affiché ; une saisie qui n'est pas un mois valide est ignorée. */
export function MonthPicker({ value, onChange }: { value: Month; onChange: (month: Month) => void }) {
  const t = useTranslations('admin.dashboard');
  return (
    <label className={styles.field}>
      {t('month')}
      <input
        type="month"
        className={styles.input}
        value={value}
        onChange={(event) => {
          const next = monthSchema.safeParse(event.target.value);
          if (next.success) onChange(next.data);
        }}
      />
    </label>
  );
}
