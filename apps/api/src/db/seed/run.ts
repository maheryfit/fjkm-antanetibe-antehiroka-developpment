import { config } from '../../config/index.js';
import { createLogger } from '../../lib/logger.js';
import { newId } from '../../lib/ids.js';
import { createDb } from '../client.js';
import { seedContent } from './content.js';
import { seedExtras } from './extras.js';
import { isContentSeeded, markContentSeeded } from './once.js';
import { seedPlaces } from './places.js';
import { seedSite } from './site.js';
import { seedTranslations } from './translations.js';
import { seedReference } from './reference.js';

const logger = createLogger(config);
const database = createDb(config.db);
try {
  await seedReference(database.db, config);
  logger.info('référentiel chargé');
  // `--once` : le contenu historique ne se charge qu'une fois par base (déploiement répété, nouveau serveur avec base restaurée).
  const once = process.argv.includes('--once');
  if (config.seed.content && once && (await isContentSeeded(database.db))) {
    logger.info('contenu historique déjà chargé : rien à faire');
  } else if (config.seed.content) {
    logger.info(await seedContent(database.db), 'contenu historique chargé');
    logger.info({ places: await seedPlaces(database.db) }, 'lieux chargés');
    await seedSite(database.db);
    logger.info('profil et textes du site chargés');
    logger.info(await seedExtras(database.db, newId, config), 'pages des sampana et photos chargées');
    logger.info(await seedTranslations(database.db), 'traductions du contenu chargées (état « machine », à relire)');
    if (once) await markContentSeeded(database.db);
  }
} finally {
  await database.close();
}
