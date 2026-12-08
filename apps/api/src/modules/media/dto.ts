import type { MediaDto } from '@fjkm/contracts';
import type { Config } from '../../config/env.js';
import type { media } from '../../db/schema/index.js';

type MediaRow = typeof media.$inferSelect;

/** Nom des fichiers d'une photo sans extension (`<nom>.webp`, `<nom>-<largeur>.webp`). */
export const fileStem = (storageKey: string): string => storageKey.replace(/[.]webp$/, '');

/**
 * Adresse publique et variantes d'une photo.
 * ponytail: les variantes se déduisent de la configuration actuelle ; si `IMAGE_VARIANT_WIDTHS` change, les anciennes photos gardent leurs fichiers mais pas leurs liens.
 */
export function mediaDto(config: Config, row: MediaRow): MediaDto {
  const base = config.storage.publicBaseUrl.replace(/[/]$/, '');
  const name = fileStem(row.storageKey);
  return {
    id: row.id,
    url: `${base}/${name}.webp`,
    variants: config.upload.variantWidths.filter((width) => width < row.width).map((width) => ({ width, url: `${base}/${name}-${width}.webp` })),
    width: row.width,
    height: row.height,
    alt: row.alt,
    caption: row.caption,
    sortOrder: row.sortOrder,
  };
}
