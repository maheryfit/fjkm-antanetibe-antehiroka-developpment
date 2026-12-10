import type { TranslationCoverageRow } from '@fjkm/contracts';
import { Card } from '@fjkm/ui';
import { useFormatter, useTranslations } from 'use-intl';
import styles from './dashboard.module.css';

const sum = (rows: TranslationCoverageRow[], field: 'approved' | 'total') => rows.reduce((total, row) => total + row[field], 0);

/** Part approuvée des fiches publiées, par langue et par type de contenu (BO-96). */
export function CoverageCard({ rows }: { rows: TranslationCoverageRow[] }) {
  const t = useTranslations('admin.dashboard');
  const format = useFormatter();
  const percent = (approved: number, total: number) => format.number(total === 0 ? 0 : approved / total, { style: 'percent', maximumFractionDigits: 0 });
  const locales = [...new Set(rows.map((row) => row.locale))];
  const types = [...new Set(rows.map((row) => row.entityType))];
  return (
    <Card>
      <section aria-labelledby="coverage-title">
        <h2 id="coverage-title" className={styles.cardTitle}>
          {t('coverage')}
        </h2>
        {locales.length === 0 ? (
          <p className={styles.muted}>{t('coverageNone')}</p>
        ) : (
          <>
            <ul className={styles.localeList}>
              {locales.map((locale) => {
                const mine = rows.filter((row) => row.locale === locale);
                return <li key={locale}>{t('coverageLocale', { locale: locale.toUpperCase(), percent: percent(sum(mine, 'approved'), sum(mine, 'total')) })}</li>;
              })}
            </ul>
            <table className={styles.coverage}>
              <thead>
                <tr>
                  <th scope="col">{t('coverageType')}</th>
                  {locales.map((locale) => (
                    <th key={locale} scope="col">
                      {locale.toUpperCase()}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {types.map((type) => (
                  <tr key={type}>
                    <th scope="row">{t(`entity.${type}`)}</th>
                    {locales.map((locale) => {
                      const row = rows.find((candidate) => candidate.locale === locale && candidate.entityType === type);
                      return <td key={locale}>{row ? t('coverageCell', { approved: row.approved, total: row.total, percent: percent(row.approved, row.total) }) : ''}</td>;
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </section>
    </Card>
  );
}
