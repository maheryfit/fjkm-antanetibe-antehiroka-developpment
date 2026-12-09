import { insertedId } from '../client.js';
import { DEFAULT_ROLES, PERMISSION_CATALOG } from '@fjkm/contracts';
import { eq, sql } from 'drizzle-orm';
import type { Config } from '../../config/env.js';
import type { Database } from '../client.js';
import * as s from '../schema/index.js';
import { assertSourceLanguage } from '../source-language.js';
import { GLOSSARY, LANGUAGES, MONITOR_CHECKS, PERSON_GROUPS, TIMELINES } from './data.js';

type Tx = Parameters<Parameters<Database['transaction']>[0]>[0];

/*
 * Idempotent : ce qui existe n'est pas réécrit, pour garder les réglages de l'équipe.
 * Exceptions : le rôle admin retrouve toutes les permissions et les cibles de supervision suivent la configuration.
 * L'upsert « key = key » signifie « insérer si absent ».
 */

async function seedLanguages(tx: Tx, defaultLocale: string) {
  await assertSourceLanguage(tx, defaultLocale);
  if (!LANGUAGES.some((language) => language.code === defaultLocale)) {
    throw new Error(`DEFAULT_LOCALE (${defaultLocale}) absente des langues de référence`);
  }
  for (const [sortOrder, language] of LANGUAGES.entries()) {
    const isSource = language.code === defaultLocale;
    await tx
      .insert(s.languages)
      .values({ ...language, sortOrder, isSource, publicEnabled: isSource, translationEnabled: !isSource })
      .onDuplicateKeyUpdate({ set: { code: sql`code` } });
  }
}

async function seedAccess(tx: Tx) {
  for (const permission of PERMISSION_CATALOG) {
    await tx
      .insert(s.permissions)
      .values({ ...permission })
      .onDuplicateKeyUpdate({ set: { module: sql`module` } });
  }
  const catalog = await tx.select().from(s.permissions);
  for (const role of DEFAULT_ROLES) {
    const [existing] = await tx.select({ id: s.roles.id }).from(s.roles).where(eq(s.roles.key, role.key));
    if (existing && !role.locked) continue;
    const roleId = existing?.id ?? insertedId(await tx.insert(s.roles).values({ key: role.key, name: role.name, isLocked: role.locked }));
    const granted = catalog.filter((p) => (role.permissions as Record<string, Record<string, boolean>>)[p.module]?.[p.action]);
    await tx
      .insert(s.rolePermissions)
      .values(granted.map((p) => ({ roleId, permissionId: p.id })))
      .onDuplicateKeyUpdate({ set: { roleId: sql`role_id` } });
  }
}

async function seedTimelines(tx: Tx) {
  for (const { categories, ...timeline } of TIMELINES) {
    await tx.insert(s.timelines).values({ ...timeline }).onDuplicateKeyUpdate({ set: { id: sql`id` } });
    const [found] = await tx.select({ id: s.timelines.id }).from(s.timelines).where(eq(s.timelines.key, timeline.key));
    if (!found) throw new Error(`frise absente : ${timeline.key}`);
    for (const [sortOrder, [slug = '', label = '']] of categories.entries()) {
      await tx
        .insert(s.timelineCategories)
        .values({ timelineId: found.id, slug, label, sortOrder })
        .onDuplicateKeyUpdate({ set: { id: sql`id` } });
    }
  }
  for (const [sortOrder, [slug, title]] of PERSON_GROUPS.entries()) {
    await tx.insert(s.personGroups).values({ slug, title, sortOrder }).onDuplicateKeyUpdate({ set: { id: sql`id` } });
  }
}

/** Les équivalents ne sont posés qu'à la création du terme : une suppression par l'équipe reste. */
async function seedGlossary(tx: Tx) {
  for (const { term, translations } of GLOSSARY) {
    const [existing] = await tx.select({ id: s.glossaryTerms.id }).from(s.glossaryTerms).where(eq(s.glossaryTerms.term, term));
    if (existing) continue;
    const termId = insertedId(await tx.insert(s.glossaryTerms).values({ term, doNotTranslate: !translations }));
    for (const [locale, targetTerm] of Object.entries(translations ?? {})) {
      await tx.insert(s.glossaryTranslations).values({ termId, locale, targetTerm });
    }
  }
}

async function seedOperations(tx: Tx, monitor: Config['monitor']) {
  for (const check of MONITOR_CHECKS) {
    const target = monitor.targets[check.key as keyof Config['monitor']['targets']];
    if (!target) continue;
    await tx
      .insert(s.monitorChecks)
      .values({ ...check, target, timeoutMs: monitor.timeoutMs })
      .onDuplicateKeyUpdate({ set: { target } });
  }
  const defaults = {
    'monitor.thresholds': { slowMs: monitor.slowMs, uptimeMin: monitor.uptimeMin, sslDays: monitor.sslDays },
    'monitor.alerts': { emails: [], enabled: false },
  };
  for (const [key, value] of Object.entries(defaults)) {
    await tx.insert(s.settings).values({ key, value }).onDuplicateKeyUpdate({ set: { key: sql`\`key\`` } });
  }
}

export async function seedReference(db: Database, config: Config): Promise<void> {
  await db.transaction(async (tx) => {
    await seedLanguages(tx, config.i18n.defaultLocale);
    await seedAccess(tx);
    await seedTimelines(tx);
    await seedGlossary(tx);
    await seedOperations(tx, config.monitor);
  });
}
