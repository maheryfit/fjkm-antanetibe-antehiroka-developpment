import type { PublicPhoto } from '@fjkm/contracts';
import styles from './PhotoFigure.module.css';

/**
 * Photo servie par l'API : déjà en WebP, en plusieurs largeurs. `srcset` laisse le navigateur choisir ;
 * `alt` vient de l'API (vide si la photo n'en a pas : elle est alors décorative).
 */
export function PhotoFigure({ photo, sizes }: { photo: PublicPhoto; sizes: string }) {
  const srcSet = [...photo.variants.map((variant) => `${variant.url} ${variant.width}w`), `${photo.url} ${photo.width}w`].join(', ');
  return (
    <figure className={styles.figure}>
      <img
        className={styles.image}
        src={photo.url}
        srcSet={srcSet}
        sizes={sizes}
        width={photo.width}
        height={photo.height}
        alt={photo.alt ?? ''}
        loading="lazy"
        decoding="async"
      />
      {photo.caption && <figcaption className={styles.caption}>{photo.caption}</figcaption>}
    </figure>
  );
}
