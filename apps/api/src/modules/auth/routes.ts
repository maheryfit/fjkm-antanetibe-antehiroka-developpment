import { idParamsSchema, loginSchema, preferencesSchema } from '@fjkm/contracts';
import type { Request, Response } from 'express';
import type { Config } from '../../config/env.js';
import { route, type Context, type RouteDef } from '../../http/routes.js';
import { AppError } from '../../lib/errors.js';
import { clearAuthCookies, setAuthCookies } from './cookies.js';
import type { AuthService, Opened } from './service.js';

const cookie = (req: Request, name: string): string | undefined => {
  const value: unknown = req.cookies?.[name];
  return typeof value === 'string' && value ? value : undefined;
};
const clientOf = (context: Context<unknown, unknown, unknown>) => ({ ip: context.ip, userAgent: context.userAgent });

export function authRoutes(service: AuthService, config: Config): RouteDef[] {
  const names = config.auth.cookie;
  const opened = (res: Response, result: Opened) => {
    setAuthCookies(res, config, result.tokens);
    return { data: result.me };
  };

  return [
    route({
      method: 'post',
      path: '/auth/login',
      access: 'public',
      limit: 'auth',
      body: loginSchema,
      handler: async (context) => opened(context.res, await service.login(context.body, clientOf(context))),
    }),
    route({
      method: 'post',
      path: '/auth/refresh',
      access: 'public',
      limit: 'private',
      handler: async (context) => {
        try {
          return opened(context.res, await service.refresh(cookie(context.req, names.refreshName), clientOf(context)));
        } catch (error) {
          if (error instanceof AppError && ['AUTH_SESSION_REVOKED', 'AUTH_REFRESH_REUSED'].includes(error.code)) {
            clearAuthCookies(context.res, config);
          }
          throw error;
        }
      },
    }),
    // Publique : l'accès peut être expiré. Seule l'origine est exigée (AUTH §7).
    route({
      method: 'post',
      path: '/auth/logout',
      access: 'public',
      handler: async (context) => {
        clearAuthCookies(context.res, config);
        const tokens = { refresh: cookie(context.req, names.refreshName), access: cookie(context.req, names.accessName) };
        await service.logout(
          { ...(tokens.refresh && { refresh: tokens.refresh }), ...(tokens.access && { access: tokens.access }) },
          clientOf(context),
        );
        return undefined;
      },
    }),
    route({
      method: 'post',
      path: '/auth/logout-all',
      access: 'session',
      handler: async (context) => {
        await service.logoutAll(context.auth, clientOf(context));
        clearAuthCookies(context.res, config);
        return undefined;
      },
    }),
    route({ method: 'get', path: '/auth/me', access: 'session', handler: async ({ auth }) => ({ data: await service.me(auth) }) }),
    route({
      method: 'get',
      path: '/auth/sessions',
      access: 'session',
      handler: async ({ auth }) => ({ data: await service.sessions(auth) }),
    }),
    route({
      method: 'delete',
      path: '/auth/sessions/:id',
      access: 'session',
      params: idParamsSchema,
      handler: async ({ auth, params, res }) => {
        await service.revokeOne(auth, params.id);
        if (params.id === auth.sessionId) clearAuthCookies(res, config);
        return undefined;
      },
    }),
    route({
      method: 'patch',
      path: '/auth/me/preferences',
      access: 'session',
      body: preferencesSchema,
      handler: async ({ auth, body }) => ({ data: await service.setUiLocale(auth, body.uiLocale) }),
    }),
  ];
}
