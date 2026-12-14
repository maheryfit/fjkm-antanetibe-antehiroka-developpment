import { z } from 'zod';
import { textFilter } from '../filters.js';
import { atLeastOne, contentListQuerySchema, optionalText, requiredText, type ContentMeta } from './common.js';

export const PLACE_TYPES = ['church', 'parking', 'meeting', 'other'] as const;
export type PlaceType = (typeof PLACE_TYPES)[number];

const fields = {
  name: requiredText(120),
  type: z.enum(PLACE_TYPES),
  address: optionalText(255),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  hours: optionalText(255),
  notes: optionalText(500),
  isMain: z.boolean(),
  coordinatesConfirmed: z.boolean(),
};

export const placeCreateSchema = z.strictObject({
  ...fields,
  type: fields.type.default('other'),
  isMain: fields.isMain.default(false),
  coordinatesConfirmed: fields.coordinatesConfirmed.default(false),
});
export const placePatchSchema = atLeastOne(z.strictObject(fields).partial());
export const placeListQuerySchema = contentListQuerySchema.extend({
  'filter[name]': textFilter,
  'filter[address]': textFilter,
  'filter[type]': z.enum(PLACE_TYPES).optional(),
});

export interface PlaceDto extends ContentMeta {
  name: string;
  type: PlaceType;
  address: string | null;
  lat: number;
  lng: number;
  hours: string | null;
  notes: string | null;
  isMain: boolean;
  coordinatesConfirmed: boolean;
}
