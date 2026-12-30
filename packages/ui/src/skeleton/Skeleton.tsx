import styles from './Skeleton.module.css';

export interface SkeletonProps {
  /** Texte annoncé aux lecteurs d'écran (« Chargement… ») ; jamais affiché. */
  label: string;
  /** `lines` : texte · `cards` : tuiles de chiffres · `table` : liste en lignes · `page` : écran entier. */
  variant?: 'lines' | 'cards' | 'table' | 'page';
}

const COUNT = { lines: 3, cards: 4, table: 6, page: 4 } as const;

/**
 * Squelette de chargement : des blocs qui scintillent à la place du contenu, pour que l'attente se voie et que la page
 * ne saute pas à l'arrivée des données. Le texte n'est lu que par les lecteurs d'écran.
 */
export function Skeleton({ label, variant = 'lines' }: SkeletonProps) {
  const blocks = Array.from({ length: COUNT[variant] }, (_, index) => index);
  return (
    <div className={`${styles.root} ${styles[variant]}`} role="status" aria-busy="true">
      <span className={styles.sr}>{label}</span>
      {variant === 'page' && <span className={`${styles.block} ${styles.title}`} aria-hidden="true" />}
      <div className={styles.group} aria-hidden="true">
        {blocks.map((index) => (
          <span key={index} className={`${styles.block} ${styles.item}`} />
        ))}
      </div>
    </div>
  );
}
