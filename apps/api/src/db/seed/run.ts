import { config } from '../../config/index.js';
import { createLogger } from '../../lib/logger.js';
import { newId } from '../../lib/ids.js';
import { createDb } from '../client.js';
import { seedContent } from './content.js';
import { seedExtras } from './extras.js';
import { seedPlaces } from './places.js';
import { seedSite } from './site.js';
import { seedReference } from './reference.js';

const logger = createLogger(config);
const database = createDb(config.db);
try {
  await seedReference(database.db, config, newId);
  logger.info('référentiel chargé');
  if (config.seed.content) {
    logger.info(await seedContent(database.db, newId), 'contenu historique chargé');
    logger.info({ places: await seedPlaces(database.db, newId) }, 'lieux chargés');
    await seedSite(database.db);
    logger.info('profil et textes du site chargés');
    logger.info(await seedExtras(database.db, newId, config), 'pages des sampana et photos chargées');
  }
} finally {
  await database.close();
}
