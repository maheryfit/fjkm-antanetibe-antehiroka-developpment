import { MAP_FRAME_ORIGINS } from '../config/maps';

interface Options {
  /** Valeur à usage unique de la requête : seuls les scripts qui la portent s'exécutent. */
  nonce: string;
  /** Hôte qui sert les photos (API). */
  mediaHost: string;
  /** Le mode développement de React a besoin d'`eval` ; jamais en production. */
  development: boolean;
}

/** Politique de la landing (AUTHENTICATION & SECURITY §9.1). Les styles en ligne restent permis : Next en pose. */
export function contentSecurityPolicy({ nonce, mediaHost, development }: Options): string {
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${mediaHost}`,
    "font-src 'self'",
    "connect-src 'self'",
    `frame-src ${MAP_FRAME_ORIGINS.join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join('; ');
}
