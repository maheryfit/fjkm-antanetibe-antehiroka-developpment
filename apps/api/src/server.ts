import { createApp } from './app.js';
import { config } from './config/index.js';
import { createDb } from './db/client.js';
import { createLogger } from './lib/logger.js';

const logger = createLogger(config);
const database = createDb(config.db);

const server = createApp({ config, logger, checkDb: database.ping }).listen(config.http.port, config.http.host, (error) => {
  if (error) {
    logger.fatal({ err: error }, 'écoute impossible');
    process.exit(1);
  }
  logger.info({ port: config.http.port }, 'API démarrée');
});
server.requestTimeout = config.http.requestTimeoutMs;

function shutdown(signal: string) {
  logger.info({ signal }, 'arrêt');
  server.close(() => void database.close().finally(() => process.exit(0)));
  server.closeIdleConnections();
}
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
