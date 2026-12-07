import { z } from 'zod';
import type { ModuleId } from './permissions.js';
import { idSchema } from './users.js';

export const MEDIA_OWNER_TYPES = ['person', 'pastor', 'timeline_entry', 'department', 'jubilee'] as const;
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
