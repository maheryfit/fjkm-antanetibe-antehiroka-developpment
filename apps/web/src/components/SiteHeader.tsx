import { useTranslations } from 'next-intl';
import { Link } from '../i18n/navigation';
import { CurrentPathSwitcher } from './CurrentPathSwitcher';
import { SectionLinks } from './SectionLinks';
import type { SwitcherLanguage } from './LanguageSwitcher';
import styles from './SiteHeader.module.css';

export function SiteHeader({ languages }: { languages: readonly SwitcherLanguage[] }) {
  const common = useTranslations('common');
  const nav = useTranslations('landing.nav');
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <Link href="/" className={styles.brand}>
          {common('appName')}
        </Link>
        <nav aria-label={nav('menu')} className={styles.menu}>
          <SectionLinks />
        </nav>
        <CurrentPathSwitcher languages={languages} />
      </div>
    </header>
  );
}
