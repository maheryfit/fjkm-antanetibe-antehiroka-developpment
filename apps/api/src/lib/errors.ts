import { ERROR_CODES, type ErrorCode, type FieldError } from '@fjkm/contracts';

interface AppErrorOptions {
  detail?: string;
  errors?: FieldError[];
  details?: Record<string, unknown>;
}

/** Erreur métier typée : le code stable détermine le statut HTTP. */
export class AppError extends Error {
  readonly status: number;

  constructor(
    readonly code: ErrorCode,
    readonly options: AppErrorOptions = {},
  ) {
    super(options.detail ?? code);
    this.name = 'AppError';
    this.status = ERROR_CODES[code];
  }
}

/** Titres techniques ; le texte affiché à l'utilisateur est traduit côté front à partir de `code`. */
export const TITLES: Record<ErrorCode, string> = {
  BAD_REQUEST: 'Requête mal formée.',
  AUTH_REQUIRED: 'Authentification requise.',
  AUTH_INVALID_CREDENTIALS: 'Identifiants invalides.',
  AUTH_TOKEN_EXPIRED: 'Jeton expiré.',
  AUTH_SESSION_REVOKED: 'Session révoquée.',
  AUTH_REFRESH_REUSED: 'Jeton de rafraîchissement rejoué.',
  FORBIDDEN: 'Permission manquante.',
  AUTH_ACCOUNT_DISABLED: 'Compte désactivé.',
  AUTH_CSRF_INVALID: 'Contrôle CSRF refusé.',
  NOT_FOUND: 'Ressource introuvable.',
  CONFLICT_UNIQUE: 'Doublon.',
  LAST_ADMIN_PROTECTED: 'Dernier administrateur protégé.',
  SELF_DELETE_FORBIDDEN: 'Suppression de son propre compte refusée.',
  ROLE_IN_USE: 'Rôle utilisé.',
  ROLE_LOCKED: 'Rôle verrouillé.',
  CONFLICT_VERSION: "L'élément a changé.",
  PAYLOAD_TOO_LARGE: 'Corps trop volumineux.',
  UNSUPPORTED_MEDIA_TYPE: 'Type de contenu non autorisé.',
  VALIDATION_ERROR: 'Les données envoyées sont invalides.',
  AUTH_ACCOUNT_LOCKED: 'Compte verrouillé temporairement.',
  PRECONDITION_REQUIRED: 'En-tête If-Match requis.',
  RATE_LIMITED: 'Trop de requêtes.',
  INTERNAL_ERROR: 'Erreur interne.',
  NOT_READY: 'Service indisponible.',
};
