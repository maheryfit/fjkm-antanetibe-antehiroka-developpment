import { eq } from 'drizzle-orm';
import type { Database } from './client.js';
import { languages } from './schema/index.js';

export class SourceLanguageMismatch extends Error {}

/** La langue source de la base ne change pas : DEFAULT_LOCALE doit la désigner (SETUP.md §4.1). */
export async function assertSourceLanguage(db: Pick<Database, 'select'>, defaultLocale: string): Promise<void> {
  const [source] = await db.select({ code: languages.code }).from(languages).where(eq(languages.isSource, true));
  if (source && source.code !== defaultLocale) {
    throw new SourceLanguageMismatch(`DEFAULT_LOCALE (${defaultLocale}) ne désigne pas la langue source de la base (${source.code})`);
  }
}
