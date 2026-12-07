import styles from './SiteFooter.module.css';

interface Props {
  name: string;
  /** Verset d'envoi du profil du site ; absent quand l'API est injoignable. */
  sendoff?: { text: string; ref: string };
  /** Langue du verset (le contenu éditorial est en malgache). */
  sendoffLang?: string;
}

export function SiteFooter({ name, sendoff, sendoffLang }: Props) {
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
      </div>
    </footer>
  );
}
