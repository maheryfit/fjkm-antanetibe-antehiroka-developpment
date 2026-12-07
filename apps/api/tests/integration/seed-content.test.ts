import { departmentCreateSchema, entryCreateSchema, jubileeCreateSchema, pastorCreateSchema, personCreateSchema } from '@fjkm/contracts';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { CONTENT } from '../../src/db/seed/content-data.js';
import { seedContent } from '../../src/db/seed/content.js';
import { newId } from '../../src/lib/ids.js';
import { actorWith, freshApi } from '../helpers/content.js';
import { startTestDb, type TestDb } from '../helpers/mysql.js';

let t: TestDb;
let admin: Awaited<ReturnType<typeof actorWith>>;
beforeAll(async () => {
  t = await startTestDb();
});
afterAll(async () => t?.stop());
beforeEach(async () => {
  const api = await freshApi(t);
  await seedContent(t.db, newId);
  admin = await actorWith(t, api, 'admin');
});

const list = async (path: string) => (await admin.call('get', `${path}${path.includes('?') ? '&' : '?'}pageSize=100`)).body;
const count = async (sql: string) => Number((await t.query(sql))[0]?.total);

describe('contenu historique', () => {
  it('charge les effectifs du prototype et les renvoie', async () => {
    await expect(seedContent(t.db, newId)).resolves.toEqual({ persons: 26, pastors: 10, fiainana: 27, fiangonana: 22, departments: 12, jubilees: 7 });
    expect(await count('SELECT COUNT(*) AS total FROM persons')).toBe(26);
    expect(await count('SELECT COUNT(*) AS total FROM pastors')).toBe(10);
    expect(await count('SELECT COUNT(*) AS total FROM timeline_entries')).toBe(49);
    expect(await count('SELECT COUNT(*) AS total FROM departments')).toBe(12);
    expect(await count('SELECT COUNT(*) AS total FROM jubilees')).toBe(7);
  });
  it('est idempotent : relancer ne duplique rien', async () => {
    await seedContent(t.db, newId);
    expect(await count('SELECT COUNT(*) AS total FROM persons')).toBe(26);
    expect(await count('SELECT COUNT(*) AS total FROM timeline_entries')).toBe(49);
    expect(await count('SELECT COUNT(*) AS total FROM timeline_entry_persons')).toBe(34);
  });
  it('garde les statuts d’origine et un seul pasteur « ankehitriny » publié', async () => {
    expect(await count("SELECT COUNT(*) AS total FROM persons WHERE status = 'draft'")).toBe(2);
    expect(await count("SELECT COUNT(*) AS total FROM timeline_entries WHERE status = 'draft'")).toBe(4);
    expect(await count('SELECT COUNT(*) AS total FROM pastors WHERE current_flag = 1')).toBe(1);
    expect(await count("SELECT COUNT(*) AS total FROM persons WHERE (status = 'published') <> (published_at IS NOT NULL)")).toBe(0);
  });
  it('garde les textes tels quels, avec leurs apostrophes et leurs identifiants d’URL', async () => {
    const persons = (await list('/persons')).data as { slug: string; name: string; roleLabel: string | null }[];
    expect(persons.find((p) => p.slug === 'rakotomanga-i-1886-1964')?.name).toBe('RAKOTOMANGA I');
    expect(persons.map((p) => p.slug).sort()).toEqual(CONTENT.persons.map((p) => p.slug).sort());
    const long = persons.find((p) => (p.roleLabel ?? '').length > 120);
    expect(long?.roleLabel).toBe(CONTENT.persons.find((p) => p.slug === long?.slug)?.roleLabel);
    const departments = (await list('/departments')).data as { slug: string; code: string; verses: { text: string; ref: string }[] }[];
    expect(departments.map((d) => d.slug).sort()).toEqual(['dorkasy', 'feon-ny-famonjena', 'fmk', 'safif', 'sampati', 'sa', 'slk', 'stk', 'svm-rf', 'taniketsa', 'vas', 'vfl'].sort());
    expect(departments.find((d) => d.slug === 'safif')?.verses[0]?.text).toHaveLength(364);
  });
  it('range les frises : catégories de la ville-église, étapes du bâtiment, années et personnes liées', async () => {
    const town = (await list('/timelines/town-church/entries')).data as { label: string; sortYear: number | null; categoryId: string | null; personIds: string[] }[];
    const building = (await list('/timelines/building/entries')).data as { label: string; sortYear: number | null; categoryId: string | null }[];
    expect([town.length, building.length]).toEqual([27, 22]);
    expect(town.every((e) => e.categoryId !== null)).toBe(true);
    expect(town.find((e) => e.label === 'Fanjakan’Andrianampoinimerina')?.sortYear).toBeNull();
    expect(building.find((e) => e.label === '1865')?.sortYear).toBe(1865);
    expect(building.some((e) => e.categoryId === null)).toBe(true);
    const linked = [...town, ...building].filter((e) => 'personIds' in e && (e as { personIds: string[] }).personIds.length > 0);
    expect(linked).toHaveLength([...CONTENT.fiainana, ...CONTENT.fiangonana].filter((e) => e.personSlugs.length > 0).length);
  });
  it('respecte les schémas de l’API : chaque ligne serait acceptée à la création', () => {
    for (const p of CONTENT.persons) expect(personCreateSchema.safeParse({ name: p.name, roleLabel: p.roleLabel, groupId: '01HZZZZZZZZZZZZZZZZZZZZZZA', yearsLabel: p.yearsLabel, note: p.note }).error).toBeUndefined();
    for (const p of CONTENT.pastors) expect(pastorCreateSchema.safeParse({ name: p.name, yearsLabel: p.yearsLabel, startYear: p.startYear, endYear: p.endYear, isCurrent: p.isCurrent }).error).toBeUndefined();
    for (const e of [...CONTENT.fiainana, ...CONTENT.fiangonana]) expect(entryCreateSchema.safeParse({ label: e.label, text: e.text }).error).toBeUndefined();
    for (const d of CONTENT.departments) expect(departmentCreateSchema.safeParse({ code: d.code, name: d.name, title: d.title, foundedYear: d.foundedYear, foundedText: d.foundedText, info: d.info, verses: d.verses }).error).toBeUndefined();
    for (const j of CONTENT.jubilees) expect(jubileeCreateSchema.safeParse({ n: j.n, title: j.title, whenLabel: j.whenLabel, leadText: j.leadText, facts: j.facts }).error).toBeUndefined();
  });
  it('ne crée aucune photo et exige le référentiel', async () => {
    expect(await count('SELECT COUNT(*) AS total FROM media')).toBe(0);
    await t.reset();
    await expect(seedContent(t.db, newId)).rejects.toThrow(/référentiel/);
  });
  it('rend le contenu lisible par l’API, trié et paginé', async () => {
    const jubilees = await list('/jubilees');
    expect(jubilees.data.map((j: { n: number }) => j.n)).toEqual([100, 115, 120, 130, 135, 140, 150]);
    expect(jubilees.data.find((j: { n: number }) => j.n === 140).facts.length).toBeGreaterThan(1);
    const pastors = await list('/pastors?sort=startYear');
    expect(pastors.data[0]).toMatchObject({ name: 'RAINIZAFIMANANA', startYear: 1873, endYear: 1885, isCurrent: false });
    expect(pastors.data.at(-1)).toMatchObject({ startYear: 2017, endYear: null, isCurrent: true });
  });
});
