import { z } from 'zod';
import { textFilter, yearRange } from '../filters.js';
import { atLeastOne, contentListQuerySchema, optionalText, requiredText, yearSchema, type ContentMeta, type PhotoDto } from './common.js';

export const pastorListQuerySchema = contentListQuerySchema.extend({ 'filter[name]': textFilter, ...yearRange });

const fields = {
  name: requiredText(80),
  yearsLabel: optionalText(40),
  startYear: yearSchema.nullish(),
  endYear: yearSchema.nullish(),
  isCurrent: z.boolean(),
};
const coherent = (value: { startYear?: number | null | undefined; endYear?: number | null | undefined }) =>
  value.startYear == null || value.endYear == null || value.endYear >= value.startYear;

export const pastorCreateSchema = z
  .strictObject({ ...fields, isCurrent: fields.isCurrent.default(false) })
  .refine(coherent, { message: 'end year before start year', path: ['endYear'] });
export const pastorPatchSchema = atLeastOne(z.strictObject(fields).partial()).refine(coherent, {
  message: 'end year before start year',
  path: ['endYear'],
});

export interface PastorDto extends ContentMeta {
  name: string;
  yearsLabel: string | null;
  startYear: number | null;
  endYear: number | null;
  isCurrent: boolean;
  photos: PhotoDto[];
}
