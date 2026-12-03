// Next ne lit pas .env.local avant de choisir son port : on le charge ici (config/ = seul accès à l'environnement).
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
// Aucune télémétrie envoyée à un tiers, sauf demande explicite.
process.env.NEXT_TELEMETRY_DISABLED ||= '1';

const next = fileURLToPath(new URL('../../../node_modules/next/dist/bin/next', import.meta.url));
const command = process.argv[2] ?? 'dev';
const port = command === 'build' ? [] : ['-p', process.env.WEB_PORT || '3000'];
spawn(process.execPath, [next, command, ...port], { stdio: 'inherit' }).on('exit', (code) => process.exit(code ?? 1));
