/*
 * Mesure Lighthouse de la landing sur la pile jetable (npm run test:lighthouse) : démarre la pile, audite l'accueil
 * dans chaque langue publique, puis arrête tout. Les budgets sont des alertes : ils ne bloquent pas encore.
 */
import { randomBytes } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { ADMIN_URL } from './env.js';

const root = fileURLToPath(new URL('..', import.meta.url));
// Lighthouse utilise le Chromium de Playwright : aucun Chrome à installer, la même version partout.
const env = { ...process.env, CHROME_PATH: chromium.executablePath(), E2E_ADMIN_PASSWORD: `e2e ${randomBytes(18).toString('base64url')}` };
const stack = spawn(process.execPath, ['--import', 'tsx', 'e2e/stack.ts'], { cwd: root, env, stdio: ['ignore', 'ignore', 'inherit'] });
try {
  for (let attempt = 0; ; attempt += 1) {
    if (await fetch(`${ADMIN_URL}/api/v1/health/ready`).then((answer) => answer.ok, () => false)) break;
    if (attempt > 600 || stack.exitCode !== null) throw new Error('la pile ne démarre pas');
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  const lhci = fileURLToPath(new URL('../node_modules/@lhci/cli/src/cli.js', import.meta.url));
  for (const command of ['collect', 'assert']) {
    const result = spawnSync(process.execPath, [lhci, command, '--config=e2e/lighthouserc.json'], { cwd: root, env, stdio: 'inherit' });
    if (result.status !== 0) process.exitCode = result.status ?? 1;
  }
} finally {
  stack.kill();
}
// Les conteneurs de la pile disparaissent avec elle (Ryuk).
process.exit();
