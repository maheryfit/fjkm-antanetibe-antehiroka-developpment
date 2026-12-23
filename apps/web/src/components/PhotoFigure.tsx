import type { PublicPhoto } from '@fjkm/contracts';
import styles from './PhotoFigure.module.css';

/**
 * Photo servie par l'API : déjà en WebP, en plusieurs largeurs. `srcset` laisse le navigateur choisir ;
 * `alt` vient de l'API (vide si la photo n'en a pas : elle est alors décorative).
 */
const srcSet = (photo: PublicPhoto) => [...photo.variants.map((variant) => `${variant.url} ${variant.width}w`), `${photo.url} ${photo.width}w`].join(', ');

/** L'image d'une photo de l'API, avec ses largeurs : partagée par la figure des pages et la galerie. */
export function PhotoImage({ photo, sizes, className }: { photo: PublicPhoto; sizes: string; className?: string | undefined }) {
  return (
    <img
      className={className}
      src={photo.url}
      srcSet={srcSet(photo)}
      sizes={sizes}
      width={photo.width}
      height={photo.height}
      alt={photo.alt ?? ''}
      loading="lazy"
      decoding="async"
    />
  );
}

export function PhotoFigure({ photo, sizes }: { photo: PublicPhoto; sizes: string }) {
  return (
    <figure className={styles.figure}>
      <PhotoImage className={styles.image} photo={photo} sizes={sizes} />
      {photo.caption && <figcaption className={styles.caption}>{photo.caption}</figcaption>}
    </figure>
  );
}
