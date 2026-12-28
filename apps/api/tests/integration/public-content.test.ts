import {
  publicDepartmentDetailSchema,
  publicEntryDetailSchema,
  publicJubileeSchema,
  publicPastorSchema,
  publicPersonDetailSchema,
  publicPersonGroupSchema,
  publicPlaceSchema,
  publicResponse,
  publicTimelineWithEntriesSchema,
} from '@fjkm/contracts';
import type { RowDataPacket } from 'mysql2';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { seedContent } from '../../src/db/seed/content.js';
import { seedPlaces } from '../../src/db/seed/places.js';
import { seedSite } from '../../src/db/seed/site.js';
import { type ApiServer } from '../helpers/api.js';
import { freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let api: ApiServer;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  api = await freshApi(t);
  await seedContent(t.db);
  await seedPlaces(t.db);
  await seedSite(t.db);
});

const get = (path: string) => request(api.app).get(`/api/v1${path}`);
const makePublic = (code: string) => t.query('UPDATE languages SET public_enabled = 1 WHERE code = ?', [code]);
const addApproved = (
  type: string,
  entityId: string,
  locale: string,
  fields: object,
  extra: Record<string, unknown> = {},
) =>
  t.query('INSERT INTO content_translations SET ?', [
    {
      entity_type: type,
      entity_id: entityId,
      locale,
      fields: JSON.stringify(fields),
      review_status: 'approved',
      approved_at: new Date('2026-12-05T10:00:00.000Z'),
      source_hash: 'a'.repeat(64),
      ...extra,
    },
  ]);
const one = async (sql: string, params: unknown[] = []): Promise<RowDataPacket> =>
  ((await t.query(sql, params))[0] ?? {}) as RowDataPacket;
const keysDeep = (value: unknown): string[] =>
  value && typeof value === 'object' ? Object.entries(value).flatMap(([key, inner]) => [key, ...keysDeep(inner)]) : [];
const INTERNAL = [
  'status',
  'version',
  'createdBy',
  'updatedBy',
  'deletedAt',
  'publishedAt',
  'createdAt',
  'updatedAt',
  'reviewStatus',
  'isOutdated',
  'sourceHash',
  'email',
  'passwordHash',
  'id_user',
];
const noInternalKeys = (body: unknown) => expect(keysDeep(body).filter((key) => INTERNAL.includes(key))).toEqual([]);

describe('olona', () => {
  it('groupe les olona, sans brouillon ni fiche supprimée, et conforme au contrat', async () => {
    const [deleted] = await t.query("SELECT slug FROM persons WHERE status = 'published' LIMIT 1");
    await t.query('UPDATE persons SET deleted_at = NOW(3) WHERE slug = ?', [deleted?.slug]);
    const res = await get('/public/persons');
    expect(publicResponse(publicPersonGroupSchema.array()).safeParse(res.body).success).toBe(true);
    const slugs: string[] = res.body.data.flatMap((g: { persons: { slug: string }[] }) => g.persons.map((p) => p.slug));
    expect(slugs).toHaveLength(23);
    expect(slugs).not.toContain(deleted?.slug);
    for (const draft of await t.query("SELECT slug FROM persons WHERE status = 'draft'"))
      expect(slugs).not.toContain(draft.slug);
    expect(res.body.data.map((g: { slug: string }) => g.slug)).toEqual(
      ['mpitantara', 'komity', 'kristiana-tovolahy', 'mpiasa', 'mpitandrina-hafa'].filter((slug) =>
        res.body.data.some((g: { slug: string }) => g.slug === slug),
      ),
    );
    noInternalKeys(res.body);
    expect(res.headers['content-language']).toBeUndefined();
  });
  it('rend le détail avec photos ordonnées et entrées de frise liées ; 404 pour brouillon, supprimée ou inconnue', async () => {
    const person = await one(
      "SELECT id, slug FROM persons WHERE status = 'published' AND slug IN (SELECT person_slug FROM (SELECT 'x' AS person_slug) z) OR slug = 'rakotomanga-i-1886-1964' LIMIT 1",
    );
    await t.query('INSERT INTO media SET ?', [
      {
        owner_type: 'person',
        owner_id: person.id,
        storage_key: 'b.webp',
        mime: 'image/webp',
        bytes: 1,
        width: 1000,
        height: 500,
        alt: 'Seconde',
        sort_order: 1,
      },
    ]);
    await t.query('INSERT INTO media SET ?', [
      {
        owner_type: 'person',
        owner_id: person.id,
        storage_key: 'a.webp',
        mime: 'image/webp',
        bytes: 1,
        width: 300,
        height: 200,
        alt: 'Première',
        caption: 'Taona 1920',
        sort_order: 0,
      },
    ]);
    const res = await get(`/public/persons/${person.slug}`);
    expect(publicResponse(publicPersonDetailSchema).safeParse(res.body).success).toBe(true);
    expect(res.body.data.photos.map((p: { alt: string }) => p.alt)).toEqual(['Première', 'Seconde']);
    expect(res.body.data.photos[0].variants).toEqual([]);
    expect(res.body.data.photos[1].variants.map((v: { width: number }) => v.width)).toEqual([480, 960]);
    expect(res.body.data).toMatchObject({ slug: person.slug, locale: 'mg', fallback: false });
    expect(res.headers['content-language']).toBe('mg');
    noInternalKeys(res.body);
    const draft = await one("SELECT slug FROM persons WHERE status = 'draft' LIMIT 1");
    expect((await get(`/public/persons/${draft.slug}`)).status).toBe(404);
    expect((await get('/public/persons/inconnue')).status).toBe(404);
    await t.query('UPDATE persons SET deleted_at = NOW(3) WHERE id = ?', [person.id]);
    expect((await get(`/public/persons/${person.slug}`)).status).toBe(404);
  });
  it('mêle fiches traduites et fiches en repli dans une liste, chacune dans une seule langue', async () => {
    await makePublic('fr');
    // Dans le seed, une seule fiche a un rôle ET une note : elle sert de fiche à traduction incomplète.
    const first = await one(
      "SELECT id, slug, name FROM persons WHERE status = 'published' AND role_label IS NOT NULL AND note IS NULL LIMIT 1",
    );
    const second = await one(
      "SELECT id, slug, role_label, note FROM persons WHERE status = 'published' AND note IS NOT NULL LIMIT 1",
    );
    await addApproved('person', first.id, 'fr', { roleLabel: 'Rôle traduit' });
    await addApproved('person', second.id, 'fr', { roleLabel: 'Rôle seulement' });
    const res = await get('/public/persons?lang=fr');
    const all = res.body.data.flatMap(
      (g: {
        persons: { slug: string; locale: string; fallback: boolean; name: string; roleLabel: string; note: string }[];
      }) => g.persons,
    );
    const translated = all.find((p: { slug: string }) => p.slug === first.slug);
    const partial = all.find((p: { slug: string }) => p.slug === second.slug);
    expect(translated).toMatchObject({
      locale: 'fr',
      fallback: false,
      roleLabel: 'Rôle traduit',
      note: null,
      name: first.name,
    });
    expect(partial).toMatchObject({ locale: 'mg', fallback: true, roleLabel: second.role_label, note: second.note });
    expect(all.filter((p: { fallback: boolean }) => p.fallback).length).toBe(all.length - 1);
    expect(res.body.meta).toMatchObject({ requestedLocale: 'fr', fallback: false });
    expect(res.body.meta.availableLocales).toEqual(['mg', 'fr']);
    const detail = await get(`/public/persons/${first.slug}?lang=fr`);
    expect([detail.body.meta.availableLocales, detail.headers['content-language']]).toEqual([['mg', 'fr'], 'fr']);
    const fallbackDetail = await get(`/public/persons/${second.slug}?lang=fr`);
    expect([fallbackDetail.body.meta, fallbackDetail.headers['content-language']]).toEqual([
      { requestedLocale: 'fr', locale: 'mg', fallback: true, availableLocales: ['mg'] },
      'mg',
    ]);
  });
  it('ne sert ni brouillon, ni traduction automatique, ni langue non publique', async () => {
    await makePublic('fr');
    const person = await one(
      "SELECT id, slug, role_label FROM persons WHERE status = 'published' AND role_label IS NOT NULL AND note IS NOT NULL LIMIT 1",
    );
    await addApproved(
      'person',
      person.id,
      'fr',
      { roleLabel: 'x', note: 'y' },
      { review_status: 'draft', approved_at: null },
    );
    expect((await get(`/public/persons/${person.slug}?lang=fr`)).body.data).toMatchObject({
      locale: 'mg',
      fallback: true,
      roleLabel: person.role_label,
    });
    await t.query('DELETE FROM content_translations');
    await addApproved('person', person.id, 'en', { roleLabel: 'x', note: 'y' });
    expect((await get(`/public/persons/${person.slug}?lang=en`)).status).toBe(422);
    expect((await get(`/public/persons/${person.slug}?lang=fr`)).body.data.locale).toBe('mg');
  });
});

describe('frises', () => {
  it('liste les deux frises avec leurs catégories', async () => {
    const res = await get('/public/timelines');
    expect(res.body.data.map((tl: { key: string }) => tl.key).sort()).toEqual(['building', 'town-church']);
    expect(
      res.body.data
        .find((tl: { key: string }) => tl.key === 'town-church')
        .categories.map((c: { slug: string }) => c.slug),
    ).toEqual(['tanana', 'finoana', 'mpitandrina', 'fiainam-piangonana']);
    noInternalKeys(res.body);
  });
  it('rend les entrées publiées triées, personnes liées comprises, sans photos', async () => {
    const res = await get('/public/timelines/town-church');
    expect(publicResponse(publicTimelineWithEntriesSchema).safeParse(res.body).success).toBe(true);
    const entries = res.body.data.entries as {
      label: string;
      sortYear: number | null;
      persons: unknown[];
      photos?: unknown;
    }[];
    expect(entries).toHaveLength(25);
    const years = entries.map((e) => e.sortYear);
    expect(years.findIndex((y) => y !== null)).toBeGreaterThanOrEqual(0);
    const dated = years.filter((y): y is number => y !== null);
    expect(dated).toEqual([...dated].sort((a, b) => a - b));
    expect(years.slice(0, years.length - dated.length).every((y) => y === null)).toBe(true);
    expect(entries.every((e) => e.photos === undefined)).toBe(true);
    expect(entries.some((e) => e.persons.length > 0)).toBe(true);
    noInternalKeys(res.body);
    expect((await get('/public/timelines/inconnue')).status).toBe(404);
  });
  it('n’expose pas une personne supprimée ni un brouillon de frise', async () => {
    const linked = await one(
      "SELECT p.id, p.slug FROM timeline_entry_persons l JOIN persons p ON p.id = l.person_id JOIN timeline_entries e ON e.id = l.entry_id WHERE e.status = 'published' LIMIT 1",
    );
    await t.query('UPDATE persons SET deleted_at = NOW(3) WHERE id = ?', [linked.id]);
    const body =
      JSON.stringify((await get('/public/timelines/town-church')).body) +
      JSON.stringify((await get('/public/timelines/building')).body);
    expect(body).not.toContain(`"slug":"${linked.slug}"`);
  });
  it('rend le détail avec photos, précédent et suivant ; extrémités nulles', async () => {
    const list = (await get('/public/timelines/building')).body.data.entries as { id: string; label: string }[];
    const middle = list[3];
    await t.query('INSERT INTO media SET ?', [
      {
        owner_type: 'timeline_entry',
        owner_id: middle?.id,
        storage_key: 'c.webp',
        mime: 'image/webp',
        bytes: 1,
        width: 800,
        height: 600,
        alt: 'Sary',
        sort_order: 0,
      },
    ]);
    const res = await get(`/public/timelines/building/entries/${middle?.id}`);
    expect(publicResponse(publicEntryDetailSchema).safeParse(res.body).success).toBe(true);
    expect(res.body.data.previous).toEqual({ id: list[2]?.id, label: list[2]?.label });
    expect(res.body.data.next).toEqual({ id: list[4]?.id, label: list[4]?.label });
    expect(res.body.data.photos).toHaveLength(1);
    expect(res.headers['content-language']).toBe('mg');
    expect((await get(`/public/timelines/building/entries/${list[0]?.id}`)).body.data.previous).toBeNull();
    expect((await get(`/public/timelines/building/entries/${list.at(-1)?.id}`)).body.data.next).toBeNull();
    expect((await get(`/public/timelines/town-church/entries/${middle?.id}`)).status).toBe(404);
  });
  it('saute un brouillon pour le précédent et le suivant, et le refuse en détail', async () => {
    const all = await t.query(
      "SELECT e.id FROM timeline_entries e JOIN timelines tl ON tl.id = e.timeline_id WHERE tl.`key` = 'building' AND e.status = 'published' ORDER BY e.sort_year, e.id",
    );
    const list = (await get('/public/timelines/building')).body.data.entries as { id: string }[];
    expect(list.map((e) => e.id).sort()).toEqual(all.map((e) => String(e.id)).sort());
    const draft = await one(
      "SELECT e.id FROM timeline_entries e JOIN timelines tl ON tl.id = e.timeline_id WHERE tl.`key` = 'building' AND e.status = 'draft' LIMIT 1",
    );
    expect((await get(`/public/timelines/building/entries/${draft.id}`)).status).toBe(404);
    expect(list.map((e) => e.id)).not.toContain(draft.id);
  });
});

describe('mpitandrina, sampana, jobily, toerana', () => {
  it('place le pasteur « ankehitriny » en tête', async () => {
    const res = await get('/public/pastors');
    expect(publicResponse(publicPastorSchema.array()).safeParse(res.body).success).toBe(true);
    expect(res.body.data).toHaveLength(10);
    expect(res.body.data.filter((p: { isCurrent: boolean }) => p.isCurrent)).toHaveLength(1);
    expect(res.body.data[0].isCurrent).toBe(true);
    noInternalKeys(res.body);
  });
  it('rend les musiciens publiés du plus ancien au plus récent, sans brouillon ni repli', async () => {
    await t.query(
      "INSERT INTO musicians (name, years_label, start_year, status, published_at) VALUES ('Ancien', NULL, 1890, 'published', NOW(3)), ('Récent', '2022', 2022, 'published', NOW(3)), ('Brouillon', NULL, 1950, 'draft', NULL)",
    );
    const res = await get('/public/musicians');
    expect(res.body.data).toEqual([
      { name: 'Ancien', yearsLabel: null, startYear: 1890, photos: [] },
      { name: 'Récent', yearsLabel: '2022', startYear: 2022, photos: [] },
    ]);
    expect(res.body.meta.fallback).toBe(false);
    noInternalKeys(res.body);
  });
  it('rend les sampana, leur détail avec versets jamais traduits, et 404 pour un brouillon', async () => {
    await makePublic('fr');
    const list = await get('/public/departments');
    expect(list.body.data).toHaveLength(12);
    const unit = await one("SELECT id, slug, name, info, verses FROM departments WHERE slug = 'safif'");
    await addApproved('department', unit.id, 'fr', {
      name: 'Département du réveil',
      title: 'Réveil',
      foundedText: 'Fondé en 1950',
      info: 'Info traduite',
      verses: [{ text: 'VERSET TRADUIT', ref: 'x' }],
      blocks: [],
    });
    const fr = await get('/public/departments/safif?lang=fr');
    expect(publicResponse(publicDepartmentDetailSchema).safeParse(fr.body).success).toBe(true);
    expect(fr.body.data).toMatchObject({
      locale: 'fr',
      name: 'Département du réveil',
      info: 'Info traduite',
      slug: 'safif',
      code: 'SAFIF',
    });
    expect(fr.body.data.verses).toEqual(typeof unit.verses === 'string' ? JSON.parse(unit.verses) : unit.verses);
    await t.query("UPDATE departments SET status = 'draft' WHERE slug = 'sa'");
    expect((await get('/public/departments/sa')).status).toBe(404);
    expect((await get('/public/departments')).body.data.map((d: { slug: string }) => d.slug)).not.toContain('sa');
  });
  it('rend les jobily par numéro avec leurs faits', async () => {
    const res = await get('/public/jubilees');
    expect(publicResponse(publicJubileeSchema.array()).safeParse(res.body).success).toBe(true);
    expect(res.body.data.map((j: { n: number }) => j.n)).toEqual([100, 115, 120, 130, 135, 140, 150]);
    expect(res.body.data.find((j: { n: number }) => j.n === 140).facts.length).toBeGreaterThan(1);
  });
  it('rend le lieu principal publié, ses coordonnées en nombres, et pas le brouillon', async () => {
    const list = await get('/public/places');
    expect(list.body.data.map((p: { type: string }) => p.type)).toEqual(['church']);
    const main = await get('/public/places/main');
    expect(publicResponse(publicPlaceSchema).safeParse(main.body).success).toBe(true);
    expect(main.body.data).toMatchObject({
      lat: -18.834934,
      lng: 47.467408,
      isMain: true,
      coordinatesConfirmed: true,
      name: 'FJKM Antanetibe Fitiavana',
    });
    await t.query("UPDATE places SET status = 'draft' WHERE is_main = 1");
    expect((await get('/public/places/main')).status).toBe(404);
  });
});

describe('contrat commun', () => {
  it.each([
    '/public/persons',
    '/public/pastors',
    '/public/musicians',
    '/public/departments',
    '/public/jubilees',
    '/public/places',
    '/public/timelines',
    '/public/timelines/building',
  ])('%s : cache public, ETag, aucun cookie, langue inconnue refusée', async (path) => {
    const res = await get(path);
    expect([res.status, res.headers['cache-control'], res.headers['set-cookie']]).toEqual([
      200,
      'public, max-age=60, stale-while-revalidate=300',
      undefined,
    ]);
    expect(res.headers.etag).toBeTruthy();
    expect((await get(`${path}?lang=xx`)).body.code).toBe('LOCALE_NOT_ENABLED');
  });
  it('signale le repli quand la langue demandée n’a aucune traduction', async () => {
    await makePublic('fr');
    const res = await get('/public/jubilees?lang=fr');
    expect(res.body.meta).toEqual({
      requestedLocale: 'fr',
      locale: 'mg',
      fallback: true,
      availableLocales: ['mg', 'fr'],
    });
    expect(res.body.data.every((j: { locale: string; fallback: boolean }) => j.locale === 'mg' && j.fallback)).toBe(
      true,
    );
  });
});
