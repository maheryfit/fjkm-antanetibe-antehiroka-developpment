import { GOOGLE_TAG_ORIGINS } from '../config/analytics';
import { MAP_FRAME_ORIGINS } from '../config/maps';

interface Options {
  /** Valeur à usage unique de la requête : seuls les scripts qui la portent s'exécutent. */
  nonce: string;
  /** Hôte qui sert les photos (API). */
  mediaHost: string;
  /** Le mode développement de React a besoin d'`eval` ; jamais en production. */
  development: boolean;
  /** Identifiant de mesure GA4 : sans lui, aucun hôte de Google n'est ouvert. */
  measurementId?: string | undefined;
  /** Conteneur Google Tag Manager : ouvre les mêmes hôtes de Google. */
  gtmId?: string | undefined;
  /** DSN public de Sentry : seul son hôte est ouvert. */
  sentryDsn?: string | undefined;
}

/** Politique de la landing (AUTHENTICATION & SECURITY §9.1). Les styles en ligne restent permis : Next en pose. */
export function contentSecurityPolicy({ nonce, mediaHost, development, measurementId, gtmId, sentryDsn }: Options): string {
  const sentry = sentryDsn ? ` ${new URL(sentryDsn).origin}` : '';
  const google = (kind: keyof typeof GOOGLE_TAG_ORIGINS) => (measurementId || gtmId ? ` ${GOOGLE_TAG_ORIGINS[kind].join(' ')}` : '');
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}'${google('script')}${development ? " 'unsafe-eval'" : ''}`,
    "style-src 'self' 'unsafe-inline'",
    `img-src 'self' data: blob: ${mediaHost}${google('image')}`,
    "font-src 'self'",
    `connect-src 'self'${google('connect')}${sentry}`,
    `frame-src ${MAP_FRAME_ORIGINS.join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
  ].join('; ');
}
