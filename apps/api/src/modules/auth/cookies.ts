import type { CookieOptions, Response } from 'express';
import type { Config } from '../../config/env.js';

const SECONDS_PER_DAY = 86_400;

const shared = (config: Config): CookieOptions => ({
  httpOnly: true,
  secure: config.auth.cookie.secure,
  sameSite: config.auth.cookie.sameSite,
});
const access = (config: Config): CookieOptions => ({ ...shared(config), path: '/' });
const refresh = (config: Config): CookieOptions => ({ ...shared(config), path: config.auth.cookie.refreshPath });

/** Sans `refresh` (fenêtre de grâce), le cookie de rafraîchissement du navigateur reste le bon. */
export function setAuthCookies(
  res: Response,
  config: Config,
  tokens: { access: string; refresh?: string; remember: boolean },
): void {
  res.cookie(config.auth.cookie.accessName, tokens.access, {
    ...access(config),
    maxAge: config.auth.accessTtlSeconds * 1000,
  });
  if (!tokens.refresh) return;
  res.cookie(config.auth.cookie.refreshName, tokens.refresh, {
    ...refresh(config),
    ...(tokens.remember && { maxAge: config.auth.rememberDays * SECONDS_PER_DAY * 1000 }),
  });
}

export function clearAuthCookies(res: Response, config: Config): void {
  res.cookie(config.auth.cookie.accessName, '', { ...access(config), maxAge: 0 });
  res.cookie(config.auth.cookie.refreshName, '', { ...refresh(config), maxAge: 0 });
}
