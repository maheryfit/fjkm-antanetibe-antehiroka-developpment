import { purgeDeleted } from '../modules/content/purge.js';
import { purgeLogs } from '../modules/logs/purge.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const { rows, files } = await purgeDeleted(deps, deps.config.retention.softDeleteDays);
  const logs = await purgeLogs(deps);
  return `Purge : ${rows} contenu(s), ${files} fichier(s), ${logs.connections} connexion(s) et ${logs.errors} erreur(s) résolue(s) supprimés.`;
});
