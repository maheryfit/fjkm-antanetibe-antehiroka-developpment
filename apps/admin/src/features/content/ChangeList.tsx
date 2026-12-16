import { useTranslations } from 'use-intl';
import { HISTORY_VALUE_MAX } from '../../config/history';

const BEFORE_AFTER = 2;

/** Différences d'une ligne d'audit (`{ champ: [avant, après] }`) : une ligne par champ, valeurs longues coupées. */
export function ChangeList({ changes }: { changes: Record<string, unknown> | null }) {
  const t = useTranslations('admin.content.history');
  if (!changes) return null;
  const shorten = (value: unknown) => {
    if (value === null || value === undefined || value === '') return t('empty');
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    return text.length > HISTORY_VALUE_MAX ? `${text.slice(0, HISTORY_VALUE_MAX)}…` : text;
  };
  const describe = (field: string, value: unknown) =>
    Array.isArray(value) && value.length === BEFORE_AFTER
      ? t('change', { field, before: shorten(value[0]), after: shorten(value[1]) })
      : t('changeValue', { field, value: shorten(value) });
  return (
    <ul>
      {Object.entries(changes).map(([field, value]) => (
        <li key={field}>{describe(field, value)}</li>
      ))}
    </ul>
  );
}
