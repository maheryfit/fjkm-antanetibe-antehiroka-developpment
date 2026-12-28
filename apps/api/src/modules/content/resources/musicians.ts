import { CONTENT_TAGS, musicianCreateSchema, musicianListQuerySchema, musicianPatchSchema } from '@fjkm/contracts';
import { musicians } from '../../../db/schema/index.js';
import { contains, withinYears } from '../../../lib/list-query.js';
import type { ResourceDef } from '../definition.js';

/** Les musiciens sont des personnes de la paroisse : ils suivent les droits du module « olona ». */
export const musiciansDef: ResourceDef = {
  name: 'musicians',
  path: '/musicians',
  module: 'olona',
  ownerType: 'musician',
  table: musicians,
  createSchema: musicianCreateSchema,
  patchSchema: musicianPatchSchema,
  querySchema: musicianListQuerySchema,
  filters: (query) => [contains(musicians.name, query['filter[name]']), withinYears(musicians.startYear, query)],
  sortable: { startYear: musicians.startYear, name: musicians.name },
  defaultSort: 'startYear',
  search: [musicians.name, musicians.yearsLabel],
  fields: ['name', 'yearsLabel', 'startYear'],
  conflictField: 'name',
  tags: [CONTENT_TAGS.musicians],
  toDto: (row) => ({ name: row.name, yearsLabel: row.yearsLabel ?? null, startYear: row.startYear ?? null }),
};
