import type { ReactNode } from 'react';
import { useTranslations } from 'use-intl';
import styles from './auth.module.css';

/** Mark of the prototype: a church on a rounded tile. */
export const Logo = ({ size, tile, line }: { size: number; tile: string; line: string }) => (
  <svg width={size} height={size} viewBox="0 0 34 34" aria-hidden="true">
    <rect width="34" height="34" rx="9" fill={tile} />
    <path d="M17 6v6M14 9h6M9 27V17l8-5 8 5v10z" fill="none" stroke={line} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    <path d="M14.5 27v-6h5v6" fill="var(--color-action)" />
  </svg>
);

const Art = () => (
  <svg className="lg__svg" viewBox="0 0 440 330" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M0 292c60-26 110-30 170-14s120 12 270-26" opacity=".35" />
    <path d="M0 312h440" opacity=".5" />
    <path d="M220 28v46M200 44h40" />
    <path d="M168 300V150l52-46 52 46v150" />
    <path d="M120 300V196l48-26M320 300V196l-48-26" />
    <path d="M60 300h320" />
    <path d="M198 300v-58a22 22 0 0 1 44 0v58" className="lg__door" />
    <circle cx="220" cy="152" r="14" />
    <path d="M220 140v24M208 152h24" opacity=".6" />
    <path d="M132 232v28M148 232v28M292 232v28M308 232v28" opacity=".6" />
  </svg>
);

/** Gabarit des pages sans session, repris de l'écran de connexion du prototype. */
export function AuthPage({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  const t = useTranslations('admin.login');
  const common = useTranslations('common');
  return (
    <div className="lg">
      <aside className="lg__art">
        <div className="lg__artin">
          <Art />
          <div className="lg__txt">
            <p className="lg__k">{t('artTitle')}</p>
            <p className="lg__d">{t('artText')}</p>
          </div>
        </div>
      </aside>
      <main className="lg__main" id="main">
        <div className="lg__card">
          <div className="lg__brand">
            <Logo size={40} tile="var(--color-brand)" line="var(--color-background)" />
            <div>
              <b>{common('appName')}</b>
              <span>{t('place')}</span>
            </div>
          </div>
          <div className={styles.content}>
            <h1>{title}</h1>
            {intro && <p className="lg__sub">{intro}</p>}
            {children}
          </div>
        </div>
        <p className="lg__foot">{t('footer', { year: String(new Date().getFullYear()) })}</p>
      </main>
    </div>
  );
}
