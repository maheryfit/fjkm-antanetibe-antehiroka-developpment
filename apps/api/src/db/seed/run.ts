import { config } from '../../config/index.js';
import { createLogger } from '../../lib/logger.js';
import { newId } from '../../lib/ids.js';
import { createDb } from '../client.js';
import { seedReference } from './reference.js';

const logger = createLogger(config);
const database = createDb(config.db);
try {
  await seedReference(database.db, config, newId);
  logger.info('référentiel chargé');
  if (config.seed.content) logger.info('contenu historique : livré avec la phase P2 (P2.7), non chargé');
} finally {
  await database.close();
}
