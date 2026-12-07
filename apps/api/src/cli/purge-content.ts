import { purgeDeleted } from '../modules/content/purge.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const { rows, files } = await purgeDeleted(deps, deps.config.retention.softDeleteDays);
  return `Purge : ${rows} contenu(s) et ${files} fichier(s) supprimés.`;
});
