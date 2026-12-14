import { CONTENT_TAGS, pastorCreateSchema, pastorListQuerySchema, pastorPatchSchema } from '@fjkm/contracts';
import { pastors } from '../../../db/schema/index.js';
import { AppError } from '../../../lib/errors.js';
import { contains, withinYears } from '../../../lib/list-query.js';
import type { ResourceDef } from '../definition.js';

export const pastorsDef: ResourceDef = {
  name: 'pastors',
  ownerType: 'pastor',
  path: '/pastors',
  module: 'mpitandrina',
  table: pastors,
  createSchema: pastorCreateSchema,
  patchSchema: pastorPatchSchema,
  querySchema: pastorListQuerySchema,
  filters: (query) => [contains(pastors.name, query['filter[name]']), withinYears(pastors.startYear, query)],
  sortable: { startYear: pastors.startYear, name: pastors.name },
  defaultSort: 'startYear',
  search: [pastors.name, pastors.yearsLabel],
  fields: ['name', 'yearsLabel', 'startYear', 'endYear', 'isCurrent'],
  // Un seul « ankehitriny » publié : la base le garantit (uq_pastors_one_current), l'erreur désigne ce champ.
  conflictField: 'isCurrent',
  tags: [CONTENT_TAGS.pastors],
  beforeSave: async (_tx, input, current) => {
    // La modification partielle ne voit qu'une des deux années : l'autre vient de la ligne actuelle.
    const start = input.startYear !== undefined ? input.startYear : current?.startYear;
    const end = input.endYear !== undefined ? input.endYear : current?.endYear;
    if (typeof start === 'number' && typeof end === 'number' && end < start) {
      throw new AppError('VALIDATION_ERROR', { errors: [{ field: 'endYear', code: 'invalid', message: 'End year before start year.' }] });
    }
  },
  toDto: (row) => ({
    name: row.name,
    yearsLabel: row.yearsLabel ?? null,
    startYear: row.startYear ?? null,
    endYear: row.endYear ?? null,
    isCurrent: Boolean(row.isCurrent),
  }),
};
