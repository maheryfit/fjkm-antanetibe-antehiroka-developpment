import { PUBLIC_PATHS, type PublicDepartment, type PublicMeta } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { FallbackNotice } from './FallbackNotice';
import { LanguageTag } from './LanguageTag';
import styles from './Blocks.module.css';

export function DepartmentList({ departments, meta, locale }: { departments: PublicDepartment[]; meta: PublicMeta; locale: string }) {
  const nav = useTranslations('landing.nav');
  return (
    <main id="contenu" className={styles.page}>
      <h1>{nav('sampana')}</h1>
      {meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}
      <ul className={styles.grid}>
        {departments.map((department) => (
          <li key={department.slug} className={styles.card} lang={department.locale === locale ? undefined : department.locale}>
            <h2>
              <Link href={`${PUBLIC_PATHS.departments}/${department.slug}`} data-loader-title={department.code}>
                {department.title}
              </Link>
            </h2>
            <p className={styles.muted}>{[department.code, department.foundedYear].filter(Boolean).join(' · ')}</p>
            {department.info && <p>{department.info}</p>}
            {department.locale !== locale && <LanguageTag shown={department.locale} />}
          </li>
        ))}
      </ul>
    </main>
  );
}
