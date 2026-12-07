import { z } from 'zod';
import { atLeastOne, factsSchema, optionalText, requiredText, type ContentMeta, type PhotoDto } from './common.js';

const fields = {
  n: z.number().int().min(1).max(999),
  title: requiredText(80),
  whenLabel: optionalText(20),
  leadText: optionalText(300),
  facts: factsSchema,
};

export const jubileeCreateSchema = z.strictObject({ ...fields, facts: fields.facts.default([]) });
export const jubileePatchSchema = atLeastOne(z.strictObject(fields).partial());

export interface JubileeDto extends ContentMeta {
  n: number;
  title: string;
  whenLabel: string | null;
  leadText: string | null;
  facts: string[];
  photos: PhotoDto[];
}
