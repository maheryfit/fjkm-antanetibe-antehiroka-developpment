import { and, eq, isNull, sql } from 'drizzle-orm';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from '../../config/env.js';
import { reencode } from '../../lib/images.js';
import { removeFiles, saveFiles } from '../../lib/storage.js';
import type { Database } from '../client.js';
import { departments, jubilees, media, pastors, persons, settings, timelineEntries, timelines } from '../schema/index.js';
import { BOOK } from './book-data.js';
import { EXTRAS } from './extras-data.js';

type Photo = (typeof EXTRAS.photos)[number];
type Owner = Photo['owner'];

async function ownerId(db: Database, owner: Owner): Promise<string | undefined> {
  switch (owner.type) {
    case 'department':
      return (await db.select({ id: departments.id }).from(departments).where(and(eq(departments.slug, owner.key), isNull(departments.deletedAt))))[0]?.id;
    case 'person':
      return (await db.select({ id: persons.id }).from(persons).where(and(eq(persons.name, owner.key), isNull(persons.deletedAt))))[0]?.id;
    case 'pastor':
      return (await db.select({ id: pastors.id }).from(pastors).where(and(eq(pastors.name, owner.key), isNull(pastors.deletedAt))))[0]?.id;
    case 'jubilee':
      return (await db.select({ id: jubilees.id }).from(jubilees).where(and(eq(jubilees.n, owner.key), isNull(jubilees.deletedAt))))[0]?.id;
    case 'timeline_entry':
      return (
        await db
          .select({ id: timelineEntries.id })
          .from(timelineEntries)
          .innerJoin(timelines, eq(timelines.id, timelineEntries.timelineId))
          .where(and(eq(timelines.key, owner.timeline), eq(timelineEntries.body, owner.key), isNull(timelineEntries.deletedAt)))
      )[0]?.id;
  }
}

/** Même traitement qu'un envoi depuis le back office : WebP, variantes, métadonnées abandonnées. */
async function addPhoto(db: Database, ids: () => string, config: Config, photo: Photo, owner: string, sortOrder: number, now: Date): Promise<void> {
  const { main, variants } = await reencode(await readFile(join(config.seed.imagesDir, photo.file)), config.upload);
  const id = ids();
  const files = [{ name: `${id}.webp`, data: main.data }, ...variants.map((variant) => ({ name: `${id}-${variant.width}.webp`, data: variant.data }))];
  await saveFiles(config.storage.localDir, files);
  try {
    await db.insert(media).values({
      id,
      ownerType: photo.owner.type,
      ownerId: owner,
      storageKey: `${id}.webp`,
      mime: 'image/webp',
      bytes: main.data.length,
      width: main.width,
      height: main.height,
      alt: photo.alt,
      caption: photo.caption,
      sortOrder,
      createdAt: now,
    });
  } catch (error) {
    await removeFiles(config.storage.localDir, files.map((file) => file.name));
    throw error;
  }
}

/**
 * Compléments du prototype de la landing : pages des sampana, photos, textes des groupes d'olona et des jobily.
 * Idempotent : des blocs déjà saisis, un propriétaire qui a déjà une photo ou un réglage existant ne sont pas repris.
 */
export async function seedExtras(db: Database, ids: () => string, config: Config, now: Date = new Date()): Promise<{ blocks: number; photos: number }> {
  if (!existsSync(config.seed.imagesDir)) throw new Error(`dossier des photos du prototype introuvable (SEED_IMAGES_DIR) : ${config.seed.imagesDir}`);

  let blocks = 0;
  for (const [slug, value] of Object.entries(EXTRAS.departmentBlocks)) {
    const [result] = await db
      .update(departments)
      .set({ blocks: value, updatedAt: now })
      .where(and(eq(departments.slug, slug), isNull(departments.deletedAt), sql`(${departments.blocks} IS NULL OR JSON_LENGTH(${departments.blocks}) = 0)`));
    blocks += result.affectedRows;
  }

  const byOwner = new Map<string, Photo[]>();
  for (const photo of EXTRAS.photos) {
    const key = JSON.stringify(photo.owner);
    byOwner.set(key, [...(byOwner.get(key) ?? []), photo]);
  }
  let photos = 0;
  for (const group of byOwner.values()) {
    const first = group[0];
    const owner = first && (await ownerId(db, first.owner));
    if (!owner) continue;
    const [existing] = await db.select({ id: media.id }).from(media).where(and(eq(media.ownerType, first.owner.type), eq(media.ownerId, owner)));
    if (existing) continue;
    for (const [sortOrder, photo] of group.entries()) {
      await addPhoto(db, ids, config, photo, owner, sortOrder, now);
      photos += 1;
    }
  }

  // Versets du livre ajoutés seulement tant que la liste est celle d'origine : une saisie de l'équipe est gardée.
  const [slk] = await db.select({ id: departments.id, verses: departments.verses }).from(departments).where(and(eq(departments.slug, 'slk'), isNull(departments.deletedAt)));
  const verses = Array.isArray(slk?.verses) ? (slk.verses as { ref?: string }[]) : [];
  if (slk && verses.length === 1 && verses[0]?.ref === 'I Kor 15:58') {
    await db.update(departments).set({ verses: [...verses, ...BOOK.slkVerses], updatedAt: now }).where(eq(departments.id, slk.id));
  }

  const book = { foreword: BOOK.foreword, authorNote: BOOK.authorNote, organ: BOOK.organ };
  for (const [key, value] of Object.entries({ 'site.olona': EXTRAS.olona, 'site.jubilees': EXTRAS.jubilees, 'site.book': book })) {
    await db.insert(settings).values({ key, value }).onDuplicateKeyUpdate({ set: { key: sql`\`key\`` } });
  }
  return { blocks, photos };
}
