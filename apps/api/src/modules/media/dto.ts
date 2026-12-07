import type { MediaDto } from '@fjkm/contracts';
import type { Config } from '../../config/env.js';
import type { media } from '../../db/schema/index.js';

type MediaRow = typeof media.$inferSelect;

/**
 * Adresse publique et variantes d'une photo.
 * ponytail: les variantes se déduisent de la configuration actuelle ; si `IMAGE_VARIANT_WIDTHS` change, les anciennes photos gardent leurs fichiers mais pas leurs liens.
 */
export function mediaDto(config: Config, row: MediaRow): MediaDto {
  const base = config.storage.publicBaseUrl.replace(/[/]$/, '');
  return {
    id: row.id,
    url: `${base}/${row.id}.webp`,
    variants: config.upload.variantWidths.filter((width) => width < row.width).map((width) => ({ width, url: `${base}/${row.id}-${width}.webp` })),
    width: row.width,
    height: row.height,
    alt: row.alt,
    caption: row.caption,
    sortOrder: row.sortOrder,
  };
}
