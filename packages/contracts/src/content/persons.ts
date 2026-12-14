import { z } from 'zod';
import { textFilter } from '../filters.js';
import { idSchema } from '../users.js';
import { atLeastOne, contentListQuerySchema, optionalText, requiredText, type ContentMeta, type PhotoDto } from './common.js';

const fields = {
  name: requiredText(80),
  roleLabel: optionalText(255),
  groupId: idSchema,
  yearsLabel: optionalText(40),
  note: optionalText(300),
};

export const personCreateSchema = z.strictObject(fields);
export const personPatchSchema = atLeastOne(z.strictObject(fields).partial());
export const personListQuerySchema = contentListQuerySchema.extend({ 'filter[group]': idSchema.optional(), 'filter[name]': textFilter, 'filter[role]': textFilter });

export interface PersonDto extends ContentMeta {
  slug: string;
  name: string;
  roleLabel: string | null;
  groupId: string;
  yearsLabel: string | null;
  note: string | null;
  photos: PhotoDto[];
}

export interface PersonGroupDto {
  id: string;
  slug: string;
  title: string;
}
