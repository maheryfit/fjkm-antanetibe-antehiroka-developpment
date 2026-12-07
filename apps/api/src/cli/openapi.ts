import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createLogger } from '../lib/logger.js';
import { createPermissionCache } from '../middleware/authorize.js';
import { createModules } from '../modules/index.js';
import { buildOpenApi } from '../openapi/build.js';
import { runCommand } from './run.js';

const OUTPUT = fileURLToPath(new URL('../../openapi.json', import.meta.url));

/** Écrit openapi.json (ignoré par Git) sans démarrer le serveur : aucune requête n'est envoyée à la base ni au courrier. */
await runCommand(async ({ config, db, ids, clock }) => {
  const definitions = createModules({
    config,
    db,
    ids,
    clock,
    logger: createLogger(config),
    mailer: { send: async () => {} },
    revalidator: { revalidate: async () => {} },
    permissions: createPermissionCache(db),
  });
  const document = buildOpenApi(definitions, { title: 'FJKM Antanetibe Fitiavana API', version: config.version.version, cookieName: config.auth.cookie.accessName });
  await writeFile(OUTPUT, `${JSON.stringify(document, null, 2)}\n`);
  return `OpenAPI écrit : ${OUTPUT} (${definitions.length} routes)`;
});
