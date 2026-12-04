import { config } from '../config/index.js';
import { createDb } from '../db/client.js';
import { systemClock } from '../lib/clock.js';
import { newId } from '../lib/ids.js';
import type { CommandDependencies } from './commands.js';

/** Ouvre la base, exécute la commande, referme ; un échec donne un code de sortie non nul. */
export async function runCommand(command: (deps: CommandDependencies) => Promise<string>): Promise<void> {
  const database = createDb(config.db);
  try {
    process.stdout.write(`${await command({ config, db: database.db, ids: newId, clock: systemClock })}\n`);
  } catch (error) {
    process.stderr.write(`${(error as Error).message}\n`);
    process.exitCode = 1;
  } finally {
    await database.close();
  }
}
