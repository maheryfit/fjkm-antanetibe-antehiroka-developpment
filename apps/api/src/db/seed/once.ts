import { eq } from 'drizzle-orm';
import type { Database } from '../client.js';
import { settings } from '../schema/index.js';

/**
 * Repère posé quand le contenu historique a été chargé. Avec `--once`, le seed ne le recharge pas : le déploiement
 * le lance à chaque version, et une base restaurée sur un nouveau serveur porte déjà ce repère (rien n'est ajouté
 * ni ne revient après une purge).
 */
export const SEED_DONE_KEY = 'seed.content.done';

export async function isContentSeeded(db: Database): Promise<boolean> {
  const [row] = await db.select({ key: settings.key }).from(settings).where(eq(settings.key, SEED_DONE_KEY));
  return Boolean(row);
}

export async function markContentSeeded(db: Database): Promise<void> {
  await db
    .insert(settings)
    .values({ key: SEED_DONE_KEY, value: { done: true } })
    .onDuplicateKeyUpdate({ set: { value: { done: true } } });
}
