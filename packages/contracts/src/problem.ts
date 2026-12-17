import { z } from 'zod';

/** Codes d'erreur stables et leur statut HTTP (API.md §1.2). */
export const ERROR_CODES = {
  BAD_REQUEST: 400,
  AUTH_REQUIRED: 401,
  AUTH_INVALID_CREDENTIALS: 401,
  AUTH_TOKEN_EXPIRED: 401,
  AUTH_SESSION_REVOKED: 401,
  AUTH_REFRESH_REUSED: 401,
  FORBIDDEN: 403,
  AUTH_ACCOUNT_DISABLED: 403,
  AUTH_CSRF_INVALID: 403,
  NOT_FOUND: 404,
  CONFLICT_UNIQUE: 409,
  LAST_ADMIN_PROTECTED: 409,
  SELF_DELETE_FORBIDDEN: 409,
  ROLE_IN_USE: 409,
  ROLE_LOCKED: 409,
  CATEGORY_IN_USE: 409,
  GROUP_IN_USE: 409,
  IDEMPOTENCY_IN_PROGRESS: 409,
  CONFLICT_VERSION: 412,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  VALIDATION_ERROR: 422,
  IDEMPOTENCY_KEY_REUSED: 422,
  LANGUAGE_IN_USE: 409,
  LANGUAGE_IS_SOURCE: 409,
  TRANSLATION_PROVIDER_DISABLED: 409,
  LOCALE_NOT_ENABLED: 422,
  LOCALE_IS_SOURCE: 422,
  TRANSLATION_INCOMPLETE: 422,
  TRANSLATION_FIELD_UNKNOWN: 422,
  UI_LOCALE_UNAVAILABLE: 422,
  TRANSLATION_QUOTA_EXCEEDED: 429,
  TRANSLATION_PROVIDER_UNAVAILABLE: 503,
  AUTH_ACCOUNT_LOCKED: 423,
  PRECONDITION_REQUIRED: 428,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  NOT_READY: 503,
} as const;
export type ErrorCode = keyof typeof ERROR_CODES;

export const fieldErrorSchema = z.strictObject({ field: z.string(), code: z.string(), message: z.string() });
export type FieldError = z.infer<typeof fieldErrorSchema>;

/** Corps `application/problem+json` (RFC 9457). */
export const problemSchema = z.strictObject({
  type: z.string(),
  title: z.string(),
  status: z.number().int(),
  code: z.enum(Object.keys(ERROR_CODES) as [ErrorCode, ...ErrorCode[]]),
  detail: z.string().optional(),
  requestId: z.string(),
  errors: z.array(fieldErrorSchema).optional(),
  retryAfterSeconds: z.number().int().optional(),
  details: z.record(z.string(), z.unknown()).optional(),
});
export type Problem = z.infer<typeof problemSchema>;
