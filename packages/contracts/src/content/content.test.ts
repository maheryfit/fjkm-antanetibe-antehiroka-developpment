import { describe, expect, it } from 'vitest';
import {
  CONTENT_TAGS,
  contentListQuerySchema,
  departmentCreateSchema,
  entryCreateSchema,
  jubileeCreateSchema,
  jubileePatchSchema,
  pastorCreateSchema,
  personCreateSchema,
  personListQuerySchema,
  personPatchSchema,
  tagsFor,
} from '../index.js';

const ID = '01HZZZZZZZZZZZZZZZZZZZZZZA';
const text = (length: number) => 'a'.repeat(length);

describe('limites de la spécification', () => {
  const person = { name: 'Rakoto', groupId: ID };
  it.each([
    ['name', 80],
    ['roleLabel', 255],
    ['yearsLabel', 40],
    ['note', 300],
  ])('olona : %s accepte %i caractères et refuse un de plus', (field, max) => {
    expect(personCreateSchema.safeParse({ ...person, [field]: text(max) }).success).toBe(true);
    expect(personCreateSchema.safeParse({ ...person, [field]: text(max + 1) }).success).toBe(false);
  });
  it('olona : nom et groupe requis, champ inconnu refusé, vide effaçable en modification', () => {
    expect(personCreateSchema.safeParse({ groupId: ID }).success).toBe(false);
    expect(personCreateSchema.safeParse({ name: 'A' }).success).toBe(false);
    expect(personCreateSchema.safeParse({ ...person, status: 'published' }).success).toBe(false);
    expect(personPatchSchema.safeParse({ note: null }).success).toBe(true);
    expect(personPatchSchema.safeParse({}).success).toBe(false);
  });
  it.each([
    ['label', 30],
    ['text', 2000],
  ])('entrée de frise : %s accepte %i et refuse un de plus', (field, max) => {
    const entry = { label: '1865', text: 'Tantara' };
    expect(entryCreateSchema.safeParse({ ...entry, [field]: text(max) }).success).toBe(true);
    expect(entryCreateSchema.safeParse({ ...entry, [field]: text(max + 1) }).success).toBe(false);
  });
  it('pasteur : nom ≤ 80, années cohérentes', () => {
    expect(pastorCreateSchema.safeParse({ name: text(80) }).success).toBe(true);
    expect(pastorCreateSchema.safeParse({ name: text(81) }).success).toBe(false);
    expect(pastorCreateSchema.safeParse({ name: 'A', startYear: 1900, endYear: 1899 }).success).toBe(false);
    expect(pastorCreateSchema.safeParse({ name: 'A', startYear: 1900, endYear: 1900 }).success).toBe(true);
  });
  it('sampana : année 1800 à 2100, versets bornés', () => {
    const department = { code: 'SA', title: 'Sekoly Alahady' };
    for (const [year, ok] of [[1799, false], [1800, true], [2100, true], [2101, false]] as const) {
      expect(departmentCreateSchema.safeParse({ ...department, foundedYear: year }).success).toBe(ok);
    }
    const verse = { text: 'Mampahery', ref: 'Lioka 15:15' };
    expect(departmentCreateSchema.safeParse({ ...department, verses: [{ ...verse, text: text(600) }] }).success).toBe(true);
    expect(departmentCreateSchema.safeParse({ ...department, verses: [{ ...verse, text: text(601) }] }).success).toBe(false);
    expect(departmentCreateSchema.safeParse({ ...department, verses: [{ ...verse, ref: text(41) }] }).success).toBe(false);
    // Le prototype a des versets sans référence : elle est facultative.
    expect(departmentCreateSchema.safeParse({ ...department, verses: [{ text: 'Mampahery' }] }).success).toBe(true);
  });
  it('jobily : n entre 1 et 999, faits bornés en nombre et en taille', () => {
    const jubilee = { title: 'Jobily 100' };
    for (const [n, ok] of [[0, false], [1, true], [999, true], [1000, false]] as const) {
      expect(jubileeCreateSchema.safeParse({ ...jubilee, n }).success).toBe(ok);
    }
    expect(jubileeCreateSchema.safeParse({ ...jubilee, n: 1, facts: Array.from({ length: 1000 }, () => 'a') }).success).toBe(false);
    expect(jubileeCreateSchema.safeParse({ ...jubilee, n: 1, facts: [text(1001)] }).success).toBe(false);
    expect(jubileeCreateSchema.safeParse({ ...jubilee, n: 1, facts: [text(1000), text(1000), text(1000), text(1000), text(1)] }).success).toBe(false);
    expect(jubileePatchSchema.safeParse({}).success).toBe(false);
  });
});

describe('étiquettes de revalidation', () => {
  it('suivent l’API.md : ressource, frise, puis ressource par langue', () => {
    expect([CONTENT_TAGS.persons, CONTENT_TAGS.timeline('town-church'), CONTENT_TAGS.timeline('building')]).toEqual(['persons', 'timeline:town-church', 'timeline:building']);
    expect(tagsFor('persons')).toEqual(['persons']);
    expect(tagsFor('persons', ['fr', 'en'])).toEqual(['persons', 'persons:fr', 'persons:en']);
  });
});

describe('liste', () => {
  it('lit la page, le tri, le filtre de groupe et la corbeille depuis la chaîne de requête', () => {
    expect(personListQuerySchema.parse({ 'filter[group]': ID, deleted: 'true', pageSize: '50' })).toMatchObject({
      'filter[group]': ID,
      deleted: true,
      pageSize: 50,
      page: 1,
    });
    expect(contentListQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(contentListQuerySchema.safeParse({ 'filter[group]': ID }).success).toBe(false);
    expect(contentListQuerySchema.safeParse({ status: 'archived' }).success).toBe(false);
  });
});
