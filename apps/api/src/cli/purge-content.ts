import { purgeDeleted } from '../modules/content/purge.js';
import { purgeLogs } from '../modules/logs/purge.js';
import { purgeMonitoring } from '../modules/monitoring/purge.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const { rows, files } = await purgeDeleted(deps, deps.config.retention.softDeleteDays);
  const logs = await purgeLogs(deps);
  const measures = await purgeMonitoring(deps);
  return `Purge : ${rows} contenu(s), ${files} fichier(s), ${logs.connections} connexion(s), ${logs.errors} erreur(s) résolue(s) et ${measures} mesure(s) de supervision supprimés.`;
});
