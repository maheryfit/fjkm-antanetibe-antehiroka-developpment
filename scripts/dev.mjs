// Lance le script `dev` de chaque application et arrête tout ensemble.
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const windows = process.platform === 'win32';
const hasDevScript = (name) => {
  const file = `apps/${name}/package.json`;
  return existsSync(file) && Boolean(JSON.parse(readFileSync(file, 'utf8')).scripts?.dev);
};
const apps = existsSync('apps') ? readdirSync('apps').filter(hasDevScript) : [];
if (apps.length === 0) {
  console.error('Aucune application avec un script "dev" dans apps/.');
  process.exit(1);
}

let stopping = false;
const children = apps.map((name) => {
  // shell : npm est un .cmd sous Windows ; la commande ne contient que des noms de dossiers du dépôt.
  const child = spawn(`npm run dev -w apps/${name}`, { shell: true, detached: !windows, stdio: ['ignore', 'pipe', 'pipe'] });
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8');
    stream.on('data', (chunk) => {
      for (const line of chunk.split(/\r?\n/)) if (line) process.stdout.write(`[${name}] ${line}\n`);
    });
  }
  child.on('exit', (code) => stop(code ?? 1));
  return child;
});

function stop(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || child.pid === undefined) continue;
    if (windows) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
    else process.kill(-child.pid, 'SIGTERM');
  }
  process.exit(code);
}

process.on('SIGINT', () => stop(0));
process.on('SIGTERM', () => stop(0));
