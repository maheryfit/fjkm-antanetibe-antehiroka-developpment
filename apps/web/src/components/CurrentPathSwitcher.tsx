'use client';

import { useLocale } from 'next-intl';
import { usePathname } from '../i18n/navigation';
import { LanguageSwitcher, type SwitcherLanguage } from './LanguageSwitcher';

/** Seule partie de l'entête qui a besoin du navigateur : elle lit l'adresse courante pour garder la page. */
export function CurrentPathSwitcher({ languages }: { languages: readonly SwitcherLanguage[] }) {
  return <LanguageSwitcher current={useLocale()} languages={languages} path={usePathname()} />;
}
