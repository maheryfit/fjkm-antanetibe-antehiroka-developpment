import { z } from 'zod';
import { emailSchema } from './auth.js';
import { dayRange, textFilter } from './filters.js';
import type { UiLocale } from './translations.js';

/** Identifiant d'une ligne : un entier, transporté comme une chaîne opaque. */
export const idSchema = z.string().regex(/^[1-9][0-9]{0,9}$/);
const name = z.string().trim().min(1).max(80);
const uiLocale = z.string().min(2).max(12);
const status = z.enum(['active', 'disabled']);

export const userCreateSchema = z.strictObject({ name, email: emailSchema, roleId: idSchema, uiLocale: uiLocale.optional() });
export const userPatchSchema = z
  .strictObject({ name: name.optional(), email: emailSchema.optional(), roleId: idSchema.optional(), status: status.optional() })
  .refine((patch) => Object.keys(patch).length > 0, 'at least one field');
export const userListQuerySchema = z.strictObject({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  'filter[role]': idSchema.optional(),
  'filter[name]': textFilter,
  'filter[email]': textFilter,
  /** Dernière connexion entre deux jours. */
  ...dayRange,
  status: status.optional(),
  sort: z.string().max(60).optional(),
});
export const idParamsSchema = z.strictObject({ id: idSchema });

export interface UserDto {
  id: string;
  name: string;
  email: string;
  status: 'active' | 'disabled';
  role: { id: string; key: string; name: string };
  uiLocale: UiLocale | null;
  /** Vrai tant que l'invitation n'a pas été acceptée. */
  invitationPending: boolean;
  lastLoginAt: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}
