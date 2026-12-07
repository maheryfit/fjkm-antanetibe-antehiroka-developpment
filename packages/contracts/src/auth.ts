import { z } from 'zod';
import type { PermissionMatrix } from './permissions.js';
import type { UiLocale } from './translations.js';

export const EMAIL_MAX = 120;
export const PASSWORD_MAX = 128;

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email().max(EMAIL_MAX));
/** La politique (longueur minimale, mots courants…) est appliquée par le service. */
export const passwordSchema = z.string().min(1).max(PASSWORD_MAX);
const tokenSchema = z.string().min(20).max(100);

export const loginSchema = z.strictObject({
  email: emailSchema,
  password: passwordSchema,
  remember: z.boolean().default(false),
});
export const forgotSchema = z.strictObject({ email: emailSchema });
/** Réinitialisation et acceptation d'invitation. */
export const resetSchema = z.strictObject({ token: tokenSchema, password: passwordSchema });
export const changePasswordSchema = z.strictObject({ currentPassword: passwordSchema, newPassword: passwordSchema });
export const preferencesSchema = z.strictObject({ uiLocale: z.string().min(2).max(12) });

export interface Me {
  user: {
    id: string;
    name: string;
    email: string;
    uiLocale: UiLocale | null;
    role: { id: string; key: string; name: string };
  };
  permissions: PermissionMatrix;
  csrfToken: string;
  session: { id: string; expiresAt: string; absoluteExpiresAt: string };
}

export interface SessionDto {
  id: string;
  userAgent: string | null;
  ip: string | null;
  createdAt: string;
  lastUsedAt: string;
  current: boolean;
}
