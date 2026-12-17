import { ERROR_CODES, type ErrorCode, type FieldError } from '@fjkm/contracts';

interface AppErrorOptions {
  detail?: string;
  errors?: FieldError[];
  details?: Record<string, unknown>;
  /** Attente demandée au client (en-tête Retry-After). */
  retryAfterSeconds?: number;
  /** Erreur d’origine : journalisée, jamais renvoyée au client. */
  cause?: unknown;
}

/** Erreur métier typée : le code stable détermine le statut HTTP. */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    readonly options: AppErrorOptions = {},
  ) {
    super(options.detail ?? code, { cause: options.cause });
    this.name = 'AppError';
    this.status = ERROR_CODES[code];
  }
}

/** Titres techniques en anglais (API.md §1.2) ; le texte affiché est traduit côté front à partir de `code`. */
export const TITLES: Record<ErrorCode, string> = {
  BAD_REQUEST: 'Malformed request.',
  AUTH_REQUIRED: 'Authentication required.',
  AUTH_INVALID_CREDENTIALS: 'Invalid credentials.',
  AUTH_TOKEN_EXPIRED: 'Access token expired.',
  AUTH_SESSION_REVOKED: 'Session revoked.',
  AUTH_REFRESH_REUSED: 'Refresh token reused.',
  FORBIDDEN: 'Missing permission.',
  AUTH_ACCOUNT_DISABLED: 'Account disabled.',
  AUTH_CSRF_INVALID: 'CSRF check failed.',
  NOT_FOUND: 'Resource not found.',
  CONFLICT_UNIQUE: 'Duplicate value.',
  LAST_ADMIN_PROTECTED: 'The last administrator is protected.',
  SELF_DELETE_FORBIDDEN: 'You cannot delete your own account.',
  ROLE_IN_USE: 'Role in use.',
  CATEGORY_IN_USE: 'Category in use.',
  GROUP_IN_USE: 'Group in use.',
  ROLE_LOCKED: 'Role locked.',
  CONFLICT_VERSION: 'The resource has changed.',
  PAYLOAD_TOO_LARGE: 'Payload too large.',
  UNSUPPORTED_MEDIA_TYPE: 'Unsupported media type.',
  VALIDATION_ERROR: 'Invalid data.',
  LANGUAGE_IN_USE: 'Language in use.',
  LANGUAGE_IS_SOURCE: 'Not allowed on the source language.',
  TRANSLATION_PROVIDER_DISABLED: 'Translation provider disabled.',
  LOCALE_NOT_ENABLED: 'Language not enabled.',
  LOCALE_IS_SOURCE: 'Cannot translate into the source language.',
  TRANSLATION_INCOMPLETE: 'Translation incomplete.',
  TRANSLATION_FIELD_UNKNOWN: 'Unknown translatable field.',
  UI_LOCALE_UNAVAILABLE: 'No interface messages for this language.',
  TRANSLATION_QUOTA_EXCEEDED: 'Daily translation quota reached.',
  TRANSLATION_PROVIDER_UNAVAILABLE: 'Translation provider unavailable.',
  AUTH_ACCOUNT_LOCKED: 'Account temporarily locked.',
  PRECONDITION_REQUIRED: 'If-Match header required.',
  IDEMPOTENCY_IN_PROGRESS: 'A request with this idempotency key is still being processed.',
  IDEMPOTENCY_KEY_REUSED: 'The idempotency key was already used for a different request.',
  RATE_LIMITED: 'Too many requests.',
  INTERNAL_ERROR: 'Internal error.',
  NOT_READY: 'Service not ready.',
};
