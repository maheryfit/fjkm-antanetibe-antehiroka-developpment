import { parseAccountArgs } from './args.js';
import { createAdmin, hasAnyUser } from './commands.js';
import { readSecret } from './read-secret.js';
import { runCommand } from './run.js';

// `--if-none` : ne rien faire (sans lire de mot de passe) quand un compte existe déjà ; le mot de passe peut alors venir de l'entrée
// standard (une ligne), jamais d'un argument.
const args = process.argv.slice(2);
const onlyIfNone = args.includes('--if-none');

await runCommand(async (deps) => {
  const account = parseAccountArgs(args.filter((arg) => arg !== '--if-none'));
  if (onlyIfNone && (await hasAnyUser(deps.db))) return 'Un compte existe déjà : aucun administrateur créé.';
  const password = await readSecret('Mot de passe : ');
  await createAdmin(deps, { ...account, password });
  return `Administrateur créé : ${account.email}`;
});
