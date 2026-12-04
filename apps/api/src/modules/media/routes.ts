import { z } from 'zod';
import type { Config } from '../../config/env.js';
import { route, type RouteDef } from '../../http/routes.js';
import { AppError } from '../../lib/errors.js';

/** Noms produits par l'API : identifiant, largeur de variante éventuelle, WebP. Aucun autre fichier n'est servi. */
const STORED_NAME = /^[0-7][0-9A-HJKMNP-TV-Z]{25}(-[0-9]{2,4})?[.]webp$/;

export function mediaRoutes(config: Config): RouteDef[] {
  return [
    // Pas de limiteur : une page en charge des dizaines, et chaque fichier reste en cache un an.
    route({
      method: 'get',
      path: '/public/media/:file',
      access: 'public',
      params: z.strictObject({ file: z.string() }),
      handler: async ({ params }) => {
        if (!STORED_NAME.test(params.file)) throw new AppError('NOT_FOUND');
        return {
          file: {
            root: config.storage.localDir,
            name: params.file,
            headers: {
              // Un nom ne désigne jamais deux contenus.
              'Cache-Control': 'public, max-age=31536000, immutable',
              // La landing affiche ces images depuis une autre origine.
              'Cross-Origin-Resource-Policy': 'cross-origin',
            },
          },
        };
      },
    }),
  ];
}
