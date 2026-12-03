import { config } from '../config/index.js';
import { createLogger } from '../lib/logger.js';
import { runMigrations } from './migrate.js';

await runMigrations(config.db);
createLogger(config).info('migrations appliquées');
