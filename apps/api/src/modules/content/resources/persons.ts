import { CONTENT_TAGS, personCreateSchema, personListQuerySchema, personPatchSchema } from '@fjkm/contracts';
import { eq } from 'drizzle-orm';
import { personGroups, persons } from '../../../db/schema/index.js';
import { AppError } from '../../../lib/errors.js';
import { contains } from '../../../lib/list-query.js';
import { slugify } from '../../../lib/slug.js';
import type { ResourceDef, Row } from '../definition.js';

const MAX_SLUG = 120;

export const personsDef: ResourceDef = {
  name: 'persons',
  ownerType: 'person',
  translation: 'person',
  path: '/persons',
  module: 'olona',
  table: persons,
  createSchema: personCreateSchema,
  patchSchema: personPatchSchema,
  querySchema: personListQuerySchema,
  sortable: { name: persons.name, updatedAt: persons.updatedAt },
  defaultSort: 'name',
  search: [persons.name, persons.roleLabel, persons.note],
  filters: (query) => [
    typeof query['filter[group]'] === 'string' ? eq(persons.groupId, query['filter[group]']) : undefined,
    contains(persons.name, query['filter[name]']),
    contains(persons.roleLabel, query['filter[role]']),
  ],
  fields: ['name', 'roleLabel', 'groupId', 'yearsLabel', 'note'],
  slug: { column: 'slug', from: (input) => slugify(`${String(input.name)} ${String(input.yearsLabel ?? '')}`, MAX_SLUG) },
  conflictField: 'name',
  tags: [CONTENT_TAGS.persons],
  beforeSave: async (tx, input) => {
    if (typeof input.groupId !== 'string') return;
    const [group] = await tx.select({ id: personGroups.id }).from(personGroups).where(eq(personGroups.id, input.groupId));
    if (!group) throw new AppError('VALIDATION_ERROR', { errors: [{ field: 'groupId', code: 'invalid', message: 'Unknown group.' }] });
  },
  toDto: (row: Row) => ({
    slug: row.slug,
    name: row.name,
    roleLabel: row.roleLabel ?? null,
    groupId: row.groupId,
    yearsLabel: row.yearsLabel ?? null,
    note: row.note ?? null,
  }),
};
