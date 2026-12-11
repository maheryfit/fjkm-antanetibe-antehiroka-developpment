import { purgeAll } from '../jobs/purge.js';
import { runCommand } from './run.js';

await runCommand(async (deps) => {
  const removed = await purgeAll(deps);
  return `Purge : ${removed.rows} contenu(s), ${removed.files} fichier(s), ${removed.connections} connexion(s), ${removed.errors} erreur(s) résolue(s), ${removed.measures} mesure(s), ${removed.sessions} session(s), ${removed.tokens} jeton(s), ${removed.audit} ligne(s) d’audit et ${removed.runs} exécution(s) supprimés.`;
});
