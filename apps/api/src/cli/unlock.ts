import { parseAccountArgs } from './args.js';
import { unlockUser } from './commands.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const { email } = parseAccountArgs(process.argv.slice(2));
  await unlockUser(deps, email);
  return `Compte déverrouillé : ${email}`;
});
