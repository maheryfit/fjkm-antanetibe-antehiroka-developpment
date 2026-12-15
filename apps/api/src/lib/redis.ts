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
  // Sans file d'attente, une commande envoyée avant la fin de la connexion échouerait : la première attend donc la connexion,
  // au plus `connectTimeoutMs` (Redis absent : on n'attend qu'une fois, ensuite le cache lit MySQL). L'écouteur d'erreurs a déjà signalé l'échec.
  const connected = client.connect().then(
    () => undefined,
    () => undefined,
  );
  const settled = new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, connectTimeoutMs);
    timer.unref();
    void connected.then(() => {
      clearTimeout(timer);
      resolve();
    });
  });
  return {
    get: (key: string) => settled.then(() => client.get(key)),
    set: (key: string, value: string, options: { EX: number }) => settled.then(() => client.set(key, value, options)),
    incr: (key: string) => settled.then(() => client.incr(key)),
    // `quit` attend une réponse qui ne viendra jamais si Redis est tombé : l'arrêt de l'API ne doit pas rester suspendu.
    quit: async () => (client.isReady ? client.quit() : client.destroy()),
  };
}
