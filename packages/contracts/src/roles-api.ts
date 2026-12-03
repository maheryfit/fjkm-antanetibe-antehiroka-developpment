import { z } from 'zod';
import type { PermissionMatrix } from './permissions.js';
import { idSchema } from './users.js';

const name = z.string().trim().min(1).max(80);
const description = z.string().trim().max(255);

export const roleCreateSchema = z.strictObject({ name, description: description.optional(), copyFromRoleId: idSchema.optional() });
export const rolePatchSchema = z
  .strictObject({ name: name.optional(), description: description.optional() })
  .refine((patch) => Object.keys(patch).length > 0, 'at least one field');
export const permissionsSchema = z.strictObject({ permissions: z.record(z.string(), z.record(z.string(), z.boolean())) });

export interface RoleDto {
  id: string;
  key: string;
  name: string;
  description: string | null;
  isLocked: boolean;
  userCount: number;
  permissions: PermissionMatrix;
}
