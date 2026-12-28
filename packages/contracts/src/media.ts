import { z } from 'zod';
import type { ModuleId } from './permissions.js';
import { idSchema } from './users.js';

export const MEDIA_OWNER_TYPES = ['person', 'pastor', 'musician', 'timeline_entry', 'department', 'jubilee'] as const;
export type MediaOwnerType = (typeof MEDIA_OWNER_TYPES)[number];

/** Modules dont une fiche peut porter des photos (API.md §2 : le droit est celui du propriétaire). */
export const MEDIA_OWNER_MODULES: readonly ModuleId[] = ['olona', 'mpitandrina', 'fiainana', 'fiangonana', 'sampana', 'jobily'];

/** Champs du formulaire `multipart/form-data` de `POST /media`, hors fichier. */
export const mediaFieldsSchema = z.strictObject({
  ownerType: z.enum(MEDIA_OWNER_TYPES),
  ownerId: idSchema,
  alt: z.string().trim().max(200).optional(),
  caption: z.string().trim().max(300).optional(),
});

export const mediaPatchSchema = z
  .strictObject({ alt: z.string().trim().max(200).nullish(), caption: z.string().trim().max(300).nullish() })
  .refine((patch) => Object.keys(patch).length > 0, 'at least one field');

/** Liste exacte des photos d'un propriétaire, dans le nouvel ordre. */
export const mediaOrderSchema = z.strictObject({
  ownerType: z.enum(MEDIA_OWNER_TYPES),
  ownerId: idSchema,
  mediaIds: z.array(idSchema).max(100),
});

export interface MediaDto {
  id: string;
  url: string;
  variants: { width: number; url: string }[];
  width: number;
  height: number;
  alt: string | null;
  caption: string | null;
  sortOrder: number;
}
