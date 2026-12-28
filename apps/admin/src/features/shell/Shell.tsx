import { canDo, type Me } from '@fjkm/contracts';
import { UI_LOCALES } from '@fjkm/i18n';
import { Toaster } from '@fjkm/ui';
import { useQueries } from '@tanstack/react-query';
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { NavLink, Outlet } from 'react-router';
import { useTranslations } from 'use-intl';
import { useErrorText } from '../../api/error-text';
import { useAuth } from '../../auth/AuthProvider';
import { Logo } from '../auth/AuthPage';
import { SECTIONS, type Section } from './menu';

/** Chaque langue se nomme elle-même. */
const nameOf = (locale: string) => new Intl.DisplayNames([locale], { type: 'language' }).of(locale) ?? locale;

const Icon = ({ children }: { children: ReactNode }) => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    {children}
  </svg>
);

/* Icons of the prototype (fjkm-backoffice/src/main.js). */
const ICONS: Record<Section['label'], ReactNode> = {
  home: (
    <>
      <rect x="3" y="3" width="6" height="8" rx="1.5" />
      <rect x="11" y="3" width="6" height="4" rx="1.5" />
      <rect x="11" y="9" width="6" height="8" rx="1.5" />
      <rect x="3" y="13" width="6" height="4" rx="1.5" />
    </>
  ),
  persons: (
    <>
      <circle cx="10" cy="7" r="3.2" />
      <path d="M3.5 16.5c.8-3 3.2-4.5 6.5-4.5s5.7 1.5 6.5 4.5" />
    </>
  ),
  pastors: (
    <>
      <path d="M10 2.5v6M7.5 5h5" />
      <path d="M4.5 17.5V12l5.5-3.5 5.5 3.5v5.5z" />
    </>
  ),
  musicians: (
    <>
      <path d="M8 14.5V4l8-1.5v10" />
      <circle cx="6" cy="14.5" r="2" />
      <circle cx="14" cy="12.5" r="2" />
    </>
  ),
  fiainana: (
    <>
      <path d="M4 3v14" />
      <circle cx="4" cy="5" r="1.5" />
      <circle cx="4" cy="10" r="1.5" />
      <circle cx="4" cy="15" r="1.5" />
      <path d="M8 5h8M8 10h6M8 15h8" />
    </>
  ),
  fiangonana: <path d="M3 17h14M5 17V9.5L10 6l5 3.5V17M10 6V2.5M8.5 4h3M8.5 17v-4h3v4" />,
  departments: (
    <>
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="14" cy="8" r="2" />
      <path d="M2.5 16c.5-2.7 2.2-4 4.5-4s4 1.3 4.5 4M12.5 12.5c2 0 3.7.9 4.3 3.5" />
    </>
  ),
  jubilees: <path d="m10 2.5 2.2 4.7 5.1.7-3.7 3.6.9 5.1L10 14.2l-4.5 2.4.9-5.1-3.7-3.6 5.1-.7z" />,
  languages: (
    <>
      <circle cx="10" cy="10" r="7" />
      <path d="M3 10h14M10 3c2 2.2 3 4.5 3 7s-1 4.8-3 7c-2-2.2-3-4.5-3-7s1-4.8 3-7z" />
    </>
  ),
  glossary: (
    <>
      <path d="M4 3.5h9.5a2 2 0 0 1 2 2V17H6a2 2 0 0 1-2-2z" />
      <path d="M4 15a2 2 0 0 1 2-2h9.5M8 7h4" />
    </>
  ),
  translations: (
    <>
      <path d="M3 4.5h8M7 3v1.5M4.5 4.5c.5 2.5 2 4.2 4 5M9.5 4.5c-.5 2.5-2.5 4.5-5 5.5" />
      <path d="M10.5 17l3-8 3 8M11.5 14.5h4" />
    </>
  ),
  places: (
    <>
      <path d="M10 17.5s5.5-4.8 5.5-9.2a5.5 5.5 0 0 0-11 0c0 4.4 5.5 9.2 5.5 9.2z" />
      <circle cx="10" cy="8.3" r="2" />
    </>
  ),
  logs: (
    <>
      <rect x="3.5" y="2.5" width="13" height="15" rx="2" />
      <path d="M6.5 7h7M6.5 10h7M6.5 13h4" />
    </>
  ),
  users: (
    <>
      <circle cx="10" cy="7" r="3" />
      <path d="M4 16.5c1-2.8 3.2-4 6-4s5 1.2 6 4" />
    </>
  ),
  roles: (
    <>
      <circle cx="7" cy="7" r="2.5" />
      <circle cx="14" cy="8" r="2" />
      <path d="M2.5 16c.5-2.7 2.2-4 4.5-4s4 1.3 4.5 4M12.5 12.5c2 0 3.7.9 4.3 3.5" />
    </>
  ),
  monitor: <path d="M2.5 10h3l2-5 3 10 2-5h5" />,
};

const GROUPS = [
  { title: null, labels: ['home'] },
  { title: 'groupContent', labels: ['persons', 'pastors', 'musicians', 'fiainana', 'fiangonana', 'departments', 'jubilees'] },
  { title: 'groupLanguages', labels: ['translations', 'languages', 'glossary'] },
  { title: 'groupSystem', labels: ['places', 'logs', 'users', 'roles', 'monitor'] },
] as const;

const MENU = 'side';
/** Sections whose menu entry shows how many records they hold. */
const COUNTED: Partial<Record<Section['label'], string>> = {
  persons: '/persons',
  pastors: '/pastors',
  fiainana: '/timelines/town-church/entries',
  fiangonana: '/timelines/building/entries',
  departments: '/departments',
  jubilees: '/jubilees',
  places: '/places',
};
/** `/flags/<code>.svg` : a language without a flag shows its code alone. */
const Flag = ({ code }: { code: string }) => <img src={`flags/${code}.svg`} alt="" width="24" height="16" />;

export function Shell() {
  const t = useTranslations('admin');
  const common = useTranslations('common');
  const errorText = useErrorText();
  const { me, api, updateMe, signOut } = useAuth();
  const main = useRef<HTMLElement>(null);
  const [failure, setFailure] = useState<unknown>();
  const [open, setOpen] = useState(false);
  const languages = useRef<HTMLDetailsElement>(null);
  const chosen = me?.user.uiLocale ?? document.documentElement.lang;
  const name = me?.user.name ?? '';
  const initials = name.split(/\s+/).map((word) => word[0]).slice(0, 2).join('').toUpperCase();
  const allowed = SECTIONS.filter(({ permission }) => canDo(me?.permissions, permission.module, permission.action));

  // Same key prefix as the lists: a creation or deletion refreshes the figure.
  const counted = allowed.flatMap(({ label }) => (COUNTED[label] ? [{ label, path: COUNTED[label] }] : []));
  const totals = useQueries({
    queries: counted.map(({ path }) => ({ queryKey: ['content', path, 'count'], queryFn: () => api.get<unknown[]>(`${path}?pageSize=1`) })),
  });
  const countOf = (label: Section['label']) => (totals[counted.findIndex((item) => item.label === label)]?.data?.meta as { total?: number } | undefined)?.total;

  // Le routeur utilise le fragment : le lien d'évitement déplace le focus sans naviguer.
  const skip = (event: MouseEvent) => {
    event.preventDefault();
    main.current?.focus();
  };

  async function choose(uiLocale: string) {
    setFailure(undefined);
    languages.current?.removeAttribute('open');
    try {
      updateMe((await api.patch<Me>('/auth/me/preferences', { uiLocale })).data);
    } catch (error) {
      setFailure(error);
    }
  }

  return (
    <div onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}>
      <a className="skip" href="#main" onClick={skip}>
        {t('skip')}
      </a>
      <header className="top">
        <button type="button" className="ib ib--light" aria-label={t('shell.menu')} aria-expanded={open} aria-controls={MENU} onClick={() => setOpen(!open)}>
          <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true">
            <path d="M3 6h16M3 11h16M3 16h16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </button>
        <span className="top__t">{t('title')}</span>
      </header>
      {open && <div className="scrim" onClick={() => setOpen(false)} />}
      <aside className={open ? 'side is-open' : 'side'} id={MENU}>
        <div className="brand">
          <Logo size={34} tile="var(--color-background)" line="var(--color-brand)" />
          <div>
            <b>{common('appName')}</b>
            <span>{t('shell.brandSub')}</span>
          </div>
        </div>
        <nav aria-label={t('nav.label')}>
          {GROUPS.map((group) => {
            const items = allowed.filter((section) => (group.labels as readonly string[]).includes(section.label));
            if (items.length === 0) return null;
            return (
              <div key={group.title ?? 'top'}>
                {group.title && <p className="nav__g">{t(`shell.${group.title}`)}</p>}
                <ul>
                  {items.map((section) => (
                    <li key={section.path}>
                      <NavLink end className="nav__i" to={section.path} onClick={() => setOpen(false)}>
                        <Icon>{ICONS[section.label]}</Icon>
                        <span>{t(`nav.${section.label}`)}</span>
                        {countOf(section.label) !== undefined && (
                          <em className="n" aria-hidden="true">
                            {countOf(section.label)}
                          </em>
                        )}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>
        <div className="side__f">
          <div className="me">
            <span className="me__a" aria-hidden="true">
              {initials}
            </span>
            <div>
              <b>{name}</b>
              <span>{me?.user.email}</span>
            </div>
          </div>
          <div className="side__a">
            <details ref={languages} className="langs">
              <summary aria-label={`${t('shell.language')} : ${chosen.toUpperCase()}`}>
                <Flag code={chosen} />
                <span>{chosen.toUpperCase()}</span>
              </summary>
              <ul>
                {UI_LOCALES.map((locale) => (
                  <li key={locale}>
                    <button type="button" lang={locale} aria-pressed={locale === chosen} title={nameOf(locale)} onClick={() => void choose(locale)}>
                      <Flag code={locale} />
                      <span>{locale.toUpperCase()}</span> <span className="sr">{nameOf(locale)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </details>
            <NavLink className="btn btn--out-light btn--sm" to="/profile" onClick={() => setOpen(false)}>
              {t('shell.profile')}
            </NavLink>
            <button type="button" className="btn btn--out-light btn--sm" onClick={() => void signOut()}>
              {t('shell.signOut')}
            </button>
          </div>
        </div>
      </aside>
      <main id="main" ref={main} className="main" tabIndex={-1}>
        <div className="view">
          {failure !== undefined && <p role="alert">{errorText(failure)}</p>}
          <Toaster closeLabel={t('form.close')}>
            <Outlet />
          </Toaster>
        </div>
      </main>
    </div>
  );
}
