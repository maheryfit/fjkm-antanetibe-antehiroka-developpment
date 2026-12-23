import type { ReactNode } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { breadcrumbLd, type Crumb } from '../lib/seo';
import { DetailMotion } from './home/HomeClient';
import { JsonLd } from './JsonLd';

interface Props {
  /** Link above the title, back to the section the page belongs to. */
  back?: { href: string; label: string };
  when?: ReactNode;
  title: ReactNode;
  /** Line under the title (founding date, role…). */
  subtitle?: ReactNode;
  /** Language of the header when it is not the page's. */
  lang?: string | undefined;
  /** Shown above the header (fallback notice). */
  notice?: ReactNode;
  className?: string;
  /** Rubrique puis page : le fil d'Ariane des moteurs de recherche (l'accueil est ajouté ici). */
  crumbs?: readonly Crumb[];
  children: ReactNode;
}

/** Frame of the prototype's inner pages (fjkm-antanetibe/src/pages.js and sampana.js). */
export function DetailPage({ back, when, title, subtitle, lang, notice, className, crumbs, children }: Props) {
  const locale = useLocale();
  const common = useTranslations('common');
  return (
    <main id="contenu" className="detail">
      {crumbs && <JsonLd data={breadcrumbLd(locale, [{ name: common('appName'), path: '/' }, ...crumbs])} />}
      <DetailMotion />
      <div id="detail">
        <div className={className ? `dwrap ${className}` : 'dwrap'}>
          {back && (
            <Link className="dback" href={back.href}>
              <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
                <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {back.label}
            </Link>
          )}
          {notice}
          <header className="dhead" lang={lang}>
            {when && <p className="when">{when}</p>}
            <h1 className="h1 dtitle">{title}</h1>
            {subtitle}
            <span className="rule" />
          </header>
          {children}
        </div>
      </div>
    </main>
  );
}

/** Round placeholder of the prototype for a person without a photo. */
export const PersonMark = () => (
  <span className="pcard__ph pcard__ph--init" aria-hidden="true">
    <svg viewBox="0 0 48 48" width="60%" height="60%">
      <circle cx="24" cy="17" r="8" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <path d="M8 42c1.5-9 8-14 16-14s14.5 5 16 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  </span>
);
