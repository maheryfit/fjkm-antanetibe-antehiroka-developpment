// Échoue si les migrations sont incohérentes ou si le schéma TypeScript a dérivé d'elles.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const migrations = () => readdirSync('src/db/migrations').filter((file) => file.endsWith('.sql'));
const kit = (command) => {
  const args = ['--import', 'tsx', '../../node_modules/drizzle-kit/bin.cjs', command];
  const { status } = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
};

kit('check');
const before = new Set(migrations());
kit('generate');
const created = migrations().filter((file) => !before.has(file));
if (created.length > 0) {
  console.error(`Dérive de schéma : migration générée (${created.join(', ')}). La relire et la committer, ou l'annuler.`);
  process.exit(1);
}
