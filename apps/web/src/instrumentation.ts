import { webEnv } from './config/env';

/** Refuse de démarrer avec une configuration invalide. */
export function register(): void {
  webEnv();
}
