import { z } from 'zod';
import { textFilter, yearRange } from '../filters.js';
import { atLeastOne, contentListQuerySchema, optionalText, requiredText, type ContentMeta, type PhotoDto } from './common.js';

export const verseSchema = z.strictObject({ text: requiredText(600), ref: z.string().trim().min(1).max(40).optional() });
/** Blocs libres de la page (`h` titre, `p` paragraphe, `kv` paires clé/valeur, `ul` puces, `after` suite). */
export const blockSchema = z.strictObject({
  h: requiredText(160),
  p: z.string().trim().max(2000).optional(),
  kv: z.array(z.tuple([requiredText(120), requiredText(300)])).max(30).optional(),
  ul: z.array(requiredText(300)).max(30).optional(),
  after: z.string().trim().max(2000).optional(),
});

const fields = {
  code: requiredText(40),
  name: optionalText(80),
  title: requiredText(160),
  foundedYear: z.number().int().min(1800).max(2100).nullish(),
  foundedText: optionalText(120),
  info: optionalText(300),
  verses: z.array(verseSchema).max(20),
  blocks: z.array(blockSchema).max(30),
};

export const departmentCreateSchema = z.strictObject({ ...fields, verses: fields.verses.default([]), blocks: fields.blocks.default([]) });
export const departmentPatchSchema = atLeastOne(z.strictObject(fields).partial());
export const departmentListQuerySchema = contentListQuerySchema.extend({ 'filter[code]': textFilter, 'filter[title]': textFilter, ...yearRange });

export interface DepartmentDto extends ContentMeta {
  slug: string;
  code: string;
  name: string | null;
  title: string;
  foundedYear: number | null;
  foundedText: string | null;
  info: string | null;
  verses: z.infer<typeof verseSchema>[];
  blocks: z.infer<typeof blockSchema>[];
  photos: PhotoDto[];
}
