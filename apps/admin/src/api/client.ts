import type { ErrorCode, FieldError, Me, Problem } from '@fjkm/contracts';

export type SignOutReason = 'user' | 'revoked' | 'expired';
export interface Envelope<T> {
  data: T;
  meta?: unknown;
}
export interface RequestOptions {
  signal?: AbortSignal | undefined;
  ifMatch?: number | undefined;
  /** Clé d'idempotence imposée par l'appelant ; sinon le client en choisit une pour chaque création (voir `request`). */
  idempotencyKey?: string | undefined;
}

/** Erreur typée d'après la réponse RFC 9457 ; `NETWORK` quand aucune réponse n'est arrivée. */
export class ApiError extends Error {
  readonly errors: FieldError[] | undefined;
  readonly retryAfterSeconds: number | undefined;
  readonly requestId: string | undefined;

  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'NETWORK',
    problem: Partial<Problem> = {},
  ) {
    super(code);
    this.name = 'ApiError';
    this.errors = problem.errors;
    this.retryAfterSeconds = problem.retryAfterSeconds;
    this.requestId = problem.requestId;
  }
}

const REVOKED = new Set(['AUTH_SESSION_REVOKED', 'AUTH_REFRESH_REUSED']);
/** Le cookie d'accès expire dans le navigateur : l'API répond alors AUTH_REQUIRED, pas seulement AUTH_TOKEN_EXPIRED. */
const RENEWABLE = new Set(['AUTH_TOKEN_EXPIRED', 'AUTH_REQUIRED']);

export function createApi({
  basePath,
  lockName,
  locks = globalThis.navigator?.locks,
}: {
  basePath: string;
  lockName: string;
  locks?: LockManager | undefined;
}) {
  // En mémoire seulement : les jetons restent dans des cookies illisibles par JavaScript.
  let csrf: string | null = null;
  let renewing: Promise<void> | undefined;
  const listeners = new Set<(reason: SignOutReason) => void>();
  const signedOut = (reason: SignOutReason) => listeners.forEach((listener) => listener(reason));

  async function send<T>(method: string, path: string, body?: unknown, options: RequestOptions = {}): Promise<Envelope<T>> {
    const headers: Record<string, string> = { Accept: 'application/json' };
    // Un formulaire : le navigateur pose lui-même le type et la frontière.
    const isForm = body instanceof FormData;
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';
    if (csrf && method !== 'GET') headers['X-CSRF-Token'] = csrf;
    if (options.ifMatch !== undefined) headers['If-Match'] = `"${options.ifMatch}"`;
    if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey;
    let response: Response;
    try {
      response = await fetch(`${basePath}${path}`, {
        method,
        headers,
        credentials: 'include',
        ...(body !== undefined && { body: isForm ? body : JSON.stringify(body) }),
        ...(options.signal && { signal: options.signal }),
      });
    } catch (error) {
      if (options.signal?.aborted) throw error;
      throw new ApiError(0, 'NETWORK');
    }
    // 204 n’a pas de corps ; un 202 (demande acceptée) peut en avoir un (état de la demande) ou non.
    if (response.status === 204) return { data: undefined as T };
    if (response.status === 202) return ((await response.json().catch(() => undefined)) ?? { data: undefined }) as Envelope<T>;
    // Une réponse non JSON (proxy, panne) reste une erreur typée.
    const payload: unknown = await response.json().catch(() => undefined);
    if (response.ok && payload) return payload as Envelope<T>;
    const problem = (payload ?? {}) as Partial<Problem>;
    throw new ApiError(response.status, problem.code ?? 'INTERNAL_ERROR', problem);
  }

  /** Un seul rafraîchissement à la fois, dans l'onglet (promesse partagée) et entre onglets (Web Locks). */
  function renew(): Promise<void> {
    const work = async () => {
      const { data } = await send<Pick<Me, 'csrfToken'>>('POST', '/auth/refresh');
      csrf = data.csrfToken;
    };
    renewing ??= Promise.resolve(locks ? locks.request(lockName, work) : work())
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) signedOut(REVOKED.has(error.code) ? 'revoked' : 'expired');
        throw error;
      })
      .finally(() => (renewing = undefined));
    return renewing;
  }

  /**
   * Clé d'idempotence des créations. Une clé est choisie une seule fois pour une intention (même route, même contenu) et reste
   * la même tant que le résultat est incertain (réseau coupé, erreur serveur, création encore en cours) : si la première
   * tentative avait en réalité abouti, le serveur rejoue sa réponse au lieu de créer un doublon. Un succès, ou un refus clair
   * (validation, droits…), efface la clé : l'envoi suivant, même identique, est une nouvelle création.
   */
  const pendingKeys = new Map<string, string>();
  const MAX_PENDING_KEYS = 50;
  const uncertain = (error: unknown) => error instanceof ApiError && (error.status === 0 || error.status >= 500 || error.code === 'IDEMPOTENCY_IN_PROGRESS');

  async function request<T>(method: string, path: string, body?: unknown, options?: RequestOptions): Promise<Envelope<T>> {
    // L'authentification n'est pas une création ; un formulaire (photo) reçoit une clé par envoi, sans mémoire.
    if (method !== 'POST' || path.startsWith('/auth/') || options?.idempotencyKey) return attempt<T>(method, path, body, options);
    const memo = body instanceof FormData ? undefined : `${path}\n${JSON.stringify(body ?? null)}`;
    const key = (memo && pendingKeys.get(memo)) || globalThis.crypto.randomUUID();
    if (memo) {
      if (pendingKeys.size >= MAX_PENDING_KEYS) pendingKeys.delete(pendingKeys.keys().next().value as string);
      pendingKeys.set(memo, key);
    }
    try {
      const result = await attempt<T>(method, path, body, { ...options, idempotencyKey: key });
      if (memo) pendingKeys.delete(memo);
      return result;
    } catch (error) {
      if (memo && !uncertain(error)) pendingKeys.delete(memo);
      throw error;
    }
  }

  async function attempt<T>(method: string, path: string, body?: unknown, options?: RequestOptions): Promise<Envelope<T>> {
    try {
      return await send<T>(method, path, body, options);
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 401) throw error;
      if (REVOKED.has(error.code)) signedOut('revoked');
      if (!RENEWABLE.has(error.code)) throw error;
    }
    await renew();
    return send<T>(method, path, body, options).catch((error: unknown) => {
      if (error instanceof ApiError && REVOKED.has(error.code)) signedOut('revoked');
      else if (error instanceof ApiError && RENEWABLE.has(error.code)) signedOut('expired');
      throw error;
    });
  }

  return {
    get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
    post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, options),
    /** Envoi de fichier (`multipart/form-data`) : mêmes règles de jeton CSRF, de rafraîchissement et de rejeu. */
    upload: <T>(path: string, form: FormData, options?: RequestOptions) => request<T>('POST', path, form, options),
    put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, body, options),
    patch: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PATCH', path, body, options),
    del: <T = undefined>(path: string, options?: RequestOptions) => request<T>('DELETE', path, undefined, options),
    setCsrf(token: string | null) {
      csrf = token;
    },
    onSignedOut(listener: (reason: SignOutReason) => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}
export type Api = ReturnType<typeof createApi>;
