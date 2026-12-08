import type { PublicPhoto } from '@fjkm/contracts';
import { PhotoFigure } from './PhotoFigure';
import styles from './Blocks.module.css';

const SIZES = '(min-width: 960px) 25vw, 100vw';

/** Grille de photos ; rien du tout quand il n'y en a pas. */
export function Photos({ photos, label }: { photos: readonly PublicPhoto[]; label: string }) {
  if (photos.length === 0) return null;
  return (
    <section aria-label={label} className={styles.photos}>
      {photos.map((photo) => (
        <PhotoFigure key={photo.url} photo={photo} sizes={SIZES} />
      ))}
    </section>
  );
}
