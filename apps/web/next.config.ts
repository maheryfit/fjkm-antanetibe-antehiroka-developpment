import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const config: NextConfig = {
  transpilePackages: ['@fjkm/ui'],
  poweredByHeader: false,
  // Les consignes des agents vivent dans AGENTS.md à la racine ; pas de fichier généré ici.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default withNextIntl(config);
