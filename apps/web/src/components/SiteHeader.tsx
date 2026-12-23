'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Link } from '../i18n/navigation';
import { CurrentPathSwitcher } from './CurrentPathSwitcher';
import { SectionLinks } from './SectionLinks';
import type { SwitcherLanguage } from './LanguageSwitcher';

const MENU = 'menu';

/** Bar of the prototype: links on wide screens, a panel opened by a burger button on narrow ones. */
export function SiteHeader({ languages }: { languages: readonly SwitcherLanguage[] }) {
  const common = useTranslations('common');
  const nav = useTranslations('landing.nav');
  const [open, setOpen] = useState(false);
  return (
    <header className="nav">
      <Link href="/" className="nav__brand">
        <svg className="nav__mark" viewBox="0 0 32 32" aria-hidden="true" focusable="false">
          <path d="M4 30V14a12 12 0 0 1 24 0v16z" />
          <path className="nav__mark-door" d="M11 30V16a5 5 0 0 1 10 0v14z" />
        </svg>
        {common('appName')}
      </Link>
      <button type="button" className="nav__burger" aria-expanded={open} aria-controls={MENU} aria-label={nav('menu')} onClick={() => setOpen(!open)}>
        <span />
        <span />
        <span />
      </button>
      <div
        id={MENU}
        className={open ? 'nav__menu is-open' : 'nav__menu'}
        onClick={(event) => (event.target as HTMLElement).closest('a') && setOpen(false)}
        onKeyDown={(event) => event.key === 'Escape' && setOpen(false)}
      >
        <nav aria-label={nav('menu')}>
          <SectionLinks />
        </nav>
        <CurrentPathSwitcher languages={languages} />
      </div>
    </header>
  );
}
