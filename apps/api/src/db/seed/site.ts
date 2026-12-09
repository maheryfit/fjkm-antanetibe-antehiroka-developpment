import { sql } from 'drizzle-orm';
import type { Database } from '../client.js';
import { settings } from '../schema/index.js';
import { SITE } from './site-data.js';

/**
 * Profil du site et textes narratifs fixes de la landing (malgache seulement, ni éditables ni traduits en v1).
 * Une clé déjà présente n'est jamais réécrite.
 */
export async function seedSite(db: Database): Promise<void> {
  const values = { 'site.profile': SITE.profile, 'site.narrative': SITE.narrative };
  for (const [key, value] of Object.entries(values)) {
    await db.insert(settings).values({ key, value }).onDuplicateKeyUpdate({ set: { key: sql`\`key\`` } });
  }
}
