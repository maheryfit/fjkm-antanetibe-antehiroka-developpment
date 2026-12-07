import { parseAccountArgs } from './args.js';
import { createAdmin } from './commands.js';
import { readSecret } from './read-secret.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const account = parseAccountArgs(process.argv.slice(2));
  const password = await readSecret('Mot de passe : ');
  await createAdmin(deps, { ...account, password });
  return `Administrateur créé : ${account.email}`;
});
