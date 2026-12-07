import { config } from '../../config/index.js';
import { createLogger } from '../../lib/logger.js';
import { newId } from '../../lib/ids.js';
import { createDb } from '../client.js';
import { seedContent } from './content.js';
import { seedReference } from './reference.js';

const logger = createLogger(config);
const database = createDb(config.db);
try {
  await seedReference(database.db, config, newId);
  logger.info('référentiel chargé');
  if (config.seed.content) logger.info(await seedContent(database.db, newId), 'contenu historique chargé');
} finally {
  await database.close();
}
