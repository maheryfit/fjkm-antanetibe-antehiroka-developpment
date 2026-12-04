import { changePasswordSchema, forgotSchema, resetSchema } from '@fjkm/contracts';
import { route, type RouteDef } from '../../http/routes.js';
import type { PasswordService } from './password-service.js';

export function passwordRoutes(service: PasswordService): RouteDef[] {
  return [
    route({
      method: 'post',
      path: '/auth/password/forgot',
      access: 'public',
      limit: 'auth',
      body: forgotSchema,
      handler: async ({ body }) => {
        service.forgot(body.email);
        return { status: 202 };
      },
    }),
    route({
      method: 'post',
      path: '/auth/password/reset',
      access: 'public',
      limit: 'auth',
      body: resetSchema,
      handler: async ({ body, ip, userAgent }) => {
        await service.reset(body.token, body.password, { ip, userAgent });
        return undefined;
      },
    }),
    route({
      method: 'post',
      path: '/auth/password/change',
      access: 'session',
      limit: 'auth',
      body: changePasswordSchema,
      handler: async ({ auth, body, ip, userAgent }) => {
        await service.change(auth, body, { ip, userAgent });
        return undefined;
      },
    }),
    route({
      method: 'post',
      path: '/auth/invitations/accept',
      access: 'public',
      limit: 'auth',
      body: resetSchema,
      handler: async ({ body, ip, userAgent }) => {
        await service.acceptInvitation(body.token, body.password, { ip, userAgent });
        return undefined;
      },
    }),
  ];
}
