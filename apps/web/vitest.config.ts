import { defineConfig } from 'vitest/config';

// next-intl importe `next/server` sans extension : il doit passer par le résolveur de Vite pour être testé.
// Les tests de composants demandent jsdom avec `// @vitest-environment jsdom` en tête de fichier.
export default defineConfig({ test: { setupFiles: ['./tests/setup.ts'], server: { deps: { inline: ['next-intl'] } } } });
