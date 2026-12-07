import type { Config } from '../config/env.js';
import { route, type RouteDef } from '../http/routes.js';
import { buildOpenApi } from './build.js';

/** Hors production et sur demande seulement ; la configuration refuse déjà l'activation en production. */
export function openApiRoutes(config: Config, definitions: () => readonly RouteDef[]): RouteDef[] {
  if (!config.docs.enabled || config.app.env === 'production') return [];
  return [
    route({
      method: 'get',
      path: '/openapi.json',
      access: 'public',
      handler: async () => ({
        raw: buildOpenApi(definitions(), { title: 'FJKM Antanetibe Fitiavana API', version: config.version.version, cookieName: config.auth.cookie.accessName }),
      }),
    }),
  ];
}
