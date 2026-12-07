import { CONTENT_TAGS, contentListQuerySchema, jubileeCreateSchema, jubileePatchSchema } from '@fjkm/contracts';
import { jubilees } from '../../../db/schema/index.js';
import type { ResourceDef } from '../definition.js';

export const jubileesDef: ResourceDef = {
  name: 'jubilees',
  path: '/jubilees',
  module: 'jobily',
  table: jubilees,
  createSchema: jubileeCreateSchema,
  patchSchema: jubileePatchSchema,
  querySchema: contentListQuerySchema,
  sortable: { n: jubilees.n },
  defaultSort: 'n',
  search: [jubilees.title, jubilees.leadText],
  fields: ['n', 'title', 'whenLabel', 'leadText', 'facts'],
  conflictField: 'n',
  tags: [CONTENT_TAGS.jubilees],
  toDto: (row) => ({
    n: row.n,
    title: row.title,
    whenLabel: row.whenLabel ?? null,
    leadText: row.leadText ?? null,
    facts: (row.facts as string[] | null) ?? [],
    // Branché à la tâche des photos (listPhotos).
    photos: [],
  }),
};
