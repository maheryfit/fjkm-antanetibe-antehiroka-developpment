import type { Logger } from 'pino';
import { createClient } from 'redis';

/**
 * Connexion à Redis (seul fichier qui importe le paquet). Redis absent ou en panne ne doit jamais arrêter l'API :
 * pas de file d'attente hors ligne (une lecture échoue tout de suite et le cache lit MySQL), reconnexion à intervalle fixe,
 * et l'écouteur d'erreurs est obligatoire (sans lui, une erreur de socket fait tomber le processus).
 * L'URL peut contenir un mot de passe : elle n'est jamais journalisée.
 */
export function connectRedis({ url, connectTimeoutMs }: { url: string; connectTimeoutMs: number }, logger: Logger) {
  const client = createClient({
    url,
    disableOfflineQueue: true,
    socket: { connectTimeout: connectTimeoutMs, reconnectStrategy: () => connectTimeoutMs },
  });
  let reported = false;
  client.on('error', (error: NodeJS.ErrnoException) => {
    if (!reported) logger.warn({ code: error.code }, 'connexion Redis en erreur');
    reported = true;
  });
  client.on('ready', () => {
    if (reported) logger.info('connexion Redis rétablie');
    reported = false;
  });
  client.connect().catch(() => undefined); // l'écouteur ci-dessus a déjà signalé l'erreur
  return {
    get: (key: string) => client.get(key),
    set: (key: string, value: string, options: { EX: number }) => client.set(key, value, options),
    incr: (key: string) => client.incr(key),
    // `quit` attend une réponse qui ne viendra jamais si Redis est tombé : l'arrêt de l'API ne doit pas rester suspendu.
    quit: async () => (client.isReady ? client.quit() : client.destroy()),
  };
}
