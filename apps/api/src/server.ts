import { createApp } from './app.js';
import { config } from './config/index.js';
import { createLogger } from './lib/logger.js';

const logger = createLogger(config);
// La base est branchée avec le client MySQL (tâche 6 du plan P0).
const checkDb = () => Promise.reject(new Error('base non configurée'));

const server = createApp({ config, logger, checkDb }).listen(config.http.port, config.http.host, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'écoute impossible');
    process.exit(1);
  }
  logger.info({ port: config.http.port }, 'API démarrée');
});
server.requestTimeout = config.http.requestTimeoutMs;

function shutdown(signal: string) {
  logger.info({ signal }, 'arrêt');
  server.close(() => process.exit(0));
  server.closeIdleConnections();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
