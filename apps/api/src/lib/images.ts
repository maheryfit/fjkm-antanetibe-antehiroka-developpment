import sharp from 'sharp';
import type { Config } from '../config/env.js';
import { AppError } from './errors.js';

export type ImageType = 'image/jpeg' | 'image/png' | 'image/webp';

const JPEG = Buffer.from('ffd8ff', 'hex');
const PNG = Buffer.from('89504e470d0a1a0a', 'hex');
/** Hauteur maximale d'une image WebP. */
const WEBP_MAX_SIDE = 16_383;

/** Type d'après les premiers octets : ni le nom ni le type annoncé par le client ne comptent. */
export function sniffType(bytes: Buffer): ImageType | undefined {
  if (bytes.subarray(0, JPEG.length).equals(JPEG)) return 'image/jpeg';
  if (bytes.subarray(0, PNG.length).equals(PNG)) return 'image/png';
  if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return undefined;
}

export interface Encoded {
  data: Buffer;
  width: number;
  height: number;
}

const refuse = (code: string, message: string, cause: unknown) =>
  new AppError('VALIDATION_ERROR', { errors: [{ field: 'file', code, message }], cause });

/** Ré-encodage complet en WebP : orientation appliquée, métadonnées (EXIF, GPS) abandonnées. */
export async function reencode(bytes: Buffer, rules: Config['upload']): Promise<{ main: Encoded; variants: Encoded[] }> {
  const type = sniffType(bytes);
  if (!type || !rules.allowedTypes.includes(type)) throw new AppError('UNSUPPORTED_MEDIA_TYPE');

  const render = async (width: number): Promise<Encoded> => {
    const { data, info } = await sharp(bytes, { limitInputPixels: rules.maxPixels })
      .rotate()
      .resize({ width, height: WEBP_MAX_SIDE, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: rules.quality })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  };

  try {
    const main = await render(rules.maxWidth);
    const variants: Encoded[] = [];
    // L'une après l'autre : la mémoire reste bornée.
    for (const width of rules.variantWidths) {
      if (width < main.width) variants.push(await render(width));
    }
    return { main, variants };
  } catch (error) {
    if (String(error).includes('pixel limit')) throw refuse('too_large', 'Image dimensions are too large.', error);
    throw refuse('invalid', 'The image cannot be read.', error);
  }
}
