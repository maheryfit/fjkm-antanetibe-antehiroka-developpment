import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

// AUTHENTICATION & SECURITY §9.1. La Content-Security-Policy à nonce des pages est posée par src/proxy.ts, qui ne voit pas
// les routes `/api`, les fichiers ni les adresses à point : cette politique statique les couvre. Le navigateur applique les deux.
const securityHeaders = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'geolocation=(), camera=(), microphone=()' },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
];

const config: NextConfig = {
  // Paquet autonome (`.next/standalone`) : le déploiement copie ce dossier sur le serveur au lieu d'y installer les dépendances.
  // La racine de traçage est celle du dépôt : les paquets `@fjkm/*` des workspaces y sont inclus.
  output: 'standalone',
  outputFileTracingRoot: fileURLToPath(new URL('../..', import.meta.url)),
  transpilePackages: ['@fjkm/ui'],
  poweredByHeader: false,
  headers: async () => [{ source: '/:path*', headers: securityHeaders }],
  // Les pages ont un squelette d'attente (loading.tsx) : Next enverrait alors <title> et la description APRÈS </head>, là où
  // Lighthouse et la plupart des outils d'aperçu ne les lisent pas. Toute requête reçoit donc les métadonnées dans <head>.
  htmlLimitedBots: /.*/,
  // Les consignes des agents vivent dans AGENTS.md à la racine ; pas de fichier généré ici.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default withNextIntl(config);
