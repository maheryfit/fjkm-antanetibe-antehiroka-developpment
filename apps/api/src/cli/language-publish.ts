import { parseArgs } from 'node:util';
import { publishLanguage } from './commands.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const { values } = parseArgs({ args: process.argv.slice(2), options: { code: { type: 'string' } } });
  const code = values.code ?? '';
  await publishLanguage(deps, code);
  return `Langue publique : ${code}`;
});
