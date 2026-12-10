import { PUBLIC_PATHS, type PublicDepartment, type PublicMeta } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { DetailPage } from './Detail';
import { FallbackNotice } from './FallbackNotice';
import { LanguageTag } from './LanguageTag';

export function DepartmentList({ departments, meta, locale }: { departments: PublicDepartment[]; meta: PublicMeta; locale: string }) {
  const nav = useTranslations('landing.nav');
  return (
    <DetailPage title={nav('sampana')} notice={meta.fallback && <FallbackNotice requested={meta.requestedLocale} shown={meta.locale} />}>
      <ul className="ledger">
        {departments.map((department) => (
          <li className="led" key={department.slug} lang={department.locale === locale ? undefined : department.locale}>
            <div className="led__link">
              <span className="led__year">{department.foundedYear}</span>
              <div>
                <h2 className="led__name">
                  <Link href={`${PUBLIC_PATHS.departments}/${department.slug}`} data-loader-title={department.code}>
                    {department.title}
                  </Link>
                </h2>
                <p>{department.code}</p>
                {department.info && <p>{department.info}</p>}
                {department.locale !== locale && <LanguageTag shown={department.locale} />}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </DetailPage>
  );
}
