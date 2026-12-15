import { languageParamsSchema, languagePatchSchema } from '@fjkm/contracts';
import { route, type RouteDef } from '../../http/routes.js';
import type { LanguageService } from './service.js';

/** `GET /languages` et `PATCH /languages/{code}` (API.md §5.4) : droits de Fiteny. */
export function languageRoutes(service: LanguageService): RouteDef[] {
  return [
    route({ method: 'get', path: '/languages', access: { module: 'fiteny', action: 'view' }, handler: async () => ({ data: await service.list() }) }),
    route({
      method: 'patch',
      path: '/languages/:code',
      access: { module: 'fiteny', action: 'edit' },
      params: languageParamsSchema,
      body: languagePatchSchema,
      handler: async (context) => ({
        data: await service.update(context.auth, context.params.code, context.body, { ip: context.ip, requestId: context.requestId }),
      }),
    }),
  ];
}
