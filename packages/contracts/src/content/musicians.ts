import { z } from 'zod';
import { textFilter, yearRange } from '../filters.js';
import { atLeastOne, contentListQuerySchema, optionalText, requiredText, yearSchema, type ContentMeta, type PhotoDto } from './common.js';

export const musicianListQuerySchema = contentListQuerySchema.extend({ 'filter[name]': textFilter, ...yearRange });

const fields = {
  name: requiredText(80),
  yearsLabel: optionalText(40),
  startYear: yearSchema.nullish(),
};

/** Mpitendry zava-maneno : les musiciens qui ont tenu l'orgue ou le clavier de la paroisse, par année de début. */
export const musicianCreateSchema = z.strictObject(fields);
export const musicianPatchSchema = atLeastOne(z.strictObject(fields).partial());

export interface MusicianDto extends ContentMeta {
  name: string;
  yearsLabel: string | null;
  startYear: number | null;
  photos: PhotoDto[];
}
