import { z } from 'zod';
import { textFilter, yearRange } from '../filters.js';
import { idSchema } from '../users.js';
import { atLeastOne, contentListQuerySchema, factsSchema, requiredText, type ContentMeta, type PhotoDto } from './common.js';

export const TIMELINE_KEYS = ['town-church', 'building'] as const;
export type TimelineKey = (typeof TIMELINE_KEYS)[number];
export const timelineParamsSchema = z.strictObject({ key: z.enum(TIMELINE_KEYS) });

const fields = {
  label: requiredText(30),
  categoryId: idSchema.nullish(),
  text: requiredText(2000),
  personIds: z.array(idSchema).max(50).refine((ids) => new Set(ids).size === ids.length, 'duplicate person'),
  facts: factsSchema,
};

export const entryCreateSchema = z.strictObject({
  ...fields,
  personIds: fields.personIds.default([]),
  facts: fields.facts.default([]),
});
export const entryPatchSchema = atLeastOne(z.strictObject(fields).partial());
export const entryListQuerySchema = contentListQuerySchema.extend({ 'filter[category]': idSchema.optional(), 'filter[label]': textFilter, 'filter[text]': textFilter, ...yearRange });

export interface TimelineEntryDto extends ContentMeta {
  timeline: TimelineKey;
  label: string;
  sortYear: number | null;
  categoryId: string | null;
  text: string;
  personIds: string[];
  facts: string[];
  photos: PhotoDto[];
}

export interface TimelineDto {
  key: TimelineKey;
  title: string;
  categories: { id: string; slug: string; label: string }[];
}
