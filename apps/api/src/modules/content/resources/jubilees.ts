import { CONTENT_TAGS, jubileeCreateSchema, jubileeListQuerySchema, jubileePatchSchema } from '@fjkm/contracts';
import { eq } from 'drizzle-orm';
import { jubilees } from '../../../db/schema/index.js';
import { contains } from '../../../lib/list-query.js';
import type { ResourceDef } from '../definition.js';

export const jubileesDef: ResourceDef = {
  name: 'jubilees',
  ownerType: 'jubilee',
  translation: 'jubilee',
  path: '/jubilees',
  module: 'jobily',
  table: jubilees,
  createSchema: jubileeCreateSchema,
  patchSchema: jubileePatchSchema,
  querySchema: jubileeListQuerySchema,
  filters: (query) => [
    contains(jubilees.title, query['filter[title]']),
    contains(jubilees.whenLabel, query['filter[when]']),
    typeof query['filter[n]'] === 'number' ? eq(jubilees.n, query['filter[n]']) : undefined,
  ],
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
  }),
};
