import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// The two settings without a default: tests must not depend on a developer's apps/admin/.env (absent in CI).
const env = { VITE_API_BASE_PATH: '/api/v1', VITE_DEFAULT_LOCALE: 'mg' };

export default defineConfig({ plugins: [react()], test: { environment: 'jsdom', setupFiles: ['./tests/setup.ts'], include: ['tests/**/*.test.{ts,tsx}'], env } });
