import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkMessages, findUnusedKeys, flatten } from './check.js';
import { MESSAGES, UI_LOCALES, loadMessages } from './index.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const consumers = ['apps/web/src', 'apps/admin/src', 'apps/api/src'].map((dir) => join(root, dir)).filter((dir) => existsSync(dir));
const sources = consumers
  .flatMap((dir) => readdirSync(dir, { recursive: true, encoding: 'utf8' }).map((file) => join(dir, file)))
  .filter((file) => /\.tsx?$/.test(file) && !file.includes('.test.'))
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n');

// Les messages d'erreur sont choisis d'après un code reçu : leur couverture est testée à part (tests/errors.test.ts).
const keys = Object.keys(flatten(loadMessages(UI_LOCALES[0]))).filter((key) => !/^(common[.](errors|fieldErrors)|admin[.](modules|actions|content[.]field))[.]/.test(key));
const problems = [
  ...checkMessages(MESSAGES),
  // Sans application consommatrice, toutes les clés seraient « inutilisées ».
  ...(consumers.length > 0 ? findUnusedKeys(keys, sources).map((key) => `clé inutilisée ${key}`) : []),
];

if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exitCode = 1;
}
