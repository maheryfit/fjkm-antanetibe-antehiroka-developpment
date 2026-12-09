import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';
import { ADMIN_URL } from './env';

// Hérité par la pile et par les workers ; jamais écrit nulle part.
process.env.E2E_ADMIN_PASSWORD ??= `e2e ${randomBytes(18).toString('base64url')}`;

const desktop = { width: 1280, height: 800 };

export default defineConfig({
  testDir: '.',
  outputDir: '../var/e2e-results',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: { baseURL: ADMIN_URL, locale: 'fr-FR', trace: 'retain-on-failure' },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: desktop } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'], viewport: desktop } },
    { name: 'webkit', use: { ...devices['Desktop Safari'], viewport: desktop } },
    { name: 'mobile', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 } }, grep: /@mobile/ },
  ],
  webServer: {
    command: 'npx tsx e2e/stack.ts',
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    url: `${ADMIN_URL}/api/v1/health/ready`,
    reuseExistingServer: false,
    // La pile encode les photos et construit la landing avant de répondre.
    timeout: 600_000,
  },
});
