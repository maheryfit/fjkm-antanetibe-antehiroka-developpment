import { CONTENT_TAGS, departmentCreateSchema, departmentListQuerySchema, departmentPatchSchema } from '@fjkm/contracts';
import { departments } from '../../../db/schema/index.js';
import { slugify } from '../../../lib/slug.js';
import type { ResourceDef } from '../definition.js';

const MAX_SLUG = 60;

export const departmentsDef: ResourceDef = {
  name: 'departments',
  path: '/departments',
  module: 'sampana',
  table: departments,
  createSchema: departmentCreateSchema,
  patchSchema: departmentPatchSchema,
  querySchema: departmentListQuerySchema,
  sortable: { foundedYear: departments.foundedYear, code: departments.code },
  defaultSort: 'code',
  search: [departments.code, departments.name, departments.title, departments.info],
  fields: ['code', 'name', 'title', 'foundedYear', 'foundedText', 'info', 'verses', 'blocks'],
  slug: { column: 'slug', from: (input) => slugify(String(input.code), MAX_SLUG) },
  conflictField: 'code',
  tags: [CONTENT_TAGS.departments],
  toDto: (row) => ({
    slug: row.slug,
    code: row.code,
    name: row.name ?? null,
    title: row.title,
    foundedYear: row.foundedYear ?? null,
    foundedText: row.foundedText ?? null,
    info: row.info ?? null,
    verses: (row.verses as unknown[] | null) ?? [],
    blocks: (row.blocks as unknown[] | null) ?? [],
    // Branché à la tâche des photos (listPhotos).
    photos: [],
  }),
};
