import { defineConfig } from 'vitest/config';

// next-intl importe `next/server` sans extension : il doit passer par le résolveur de Vite pour être testé.
export default defineConfig({ test: { server: { deps: { inline: ['next-intl'] } } } });
