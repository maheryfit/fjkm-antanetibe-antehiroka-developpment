import type { ReactNode } from 'react';
import styles from './SiteFooter.module.css';

interface Props {
  name: string;
  /** Verset d'envoi du profil du site ; absent quand l'API est injoignable. */
  sendoff?: { text: string; ref: string };
  /** Langue du verset (le contenu éditorial est en malgache). */
  sendoffLang?: string;
  /** Ce qui suit le nom : réglages de l'internaute (choix de mesure). */
  children?: ReactNode;
}

export function SiteFooter({ name, sendoff, sendoffLang, children }: Props) {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        {sendoff && (
          <figure className={styles.verse}>
            <blockquote lang={sendoffLang} className={styles.text}>
              <p>{sendoff.text}</p>
            </blockquote>
            <figcaption lang={sendoffLang}>{sendoff.ref}</figcaption>
          </figure>
        )}
        <p className={styles.name}>{name}</p>
        {children}
      </div>
    </footer>
  );
}
