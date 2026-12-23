import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { AUTHOR_URL } from '../config/credit';

interface Props {
  name: string;
  /** Verset d'envoi du profil du site ; absent quand l'API est injoignable. */
  sendoff?: { text: string; ref: string };
  /** Langue du verset (le contenu éditorial est en malgache). */
  sendoffLang?: string;
  /** Années et lieu, remerciements du jubilé : absents quand l'API est injoignable. */
  about?: string;
  thanks?: string | undefined;
  /** Ce qui suit : réglages de l'internaute (choix de mesure). */
  children?: ReactNode;
}

export function SiteFooter({ name, sendoff, sendoffLang, about, thanks, children }: Props) {
  const t = useTranslations('landing.home');
  return (
    <footer className="foot">
      <div className="wrap foot__inner">
        <div>
          <p className="foot__name">{name}</p>
          {about && <p className="foot__years">{about}</p>}
        </div>
        {sendoff && (
          <figure className="foot__verse">
            <blockquote lang={sendoffLang}>
              <p>{sendoff.text}</p>
            </blockquote>
            <figcaption lang={sendoffLang}>{sendoff.ref}</figcaption>
          </figure>
        )}
        {thanks && (
          <p className="foot__thanks" lang={sendoffLang}>
            {thanks}
          </p>
        )}
      </div>
      <p className="foot__end">{t('thanksYou')}</p>
      <div className="foot__credit">
        <p>
          {t.rich('credit', {
            year: new Date().getFullYear(),
            author: (name) => (
              <a href={AUTHOR_URL} target="_blank" rel="noopener">
                {name}
              </a>
            ),
          })}
        </p>
        {children}
      </div>
    </footer>
  );
}
