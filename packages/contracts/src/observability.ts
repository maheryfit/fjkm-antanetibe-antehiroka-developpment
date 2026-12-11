/**
 * Nettoyage d'un événement avant son envoi à un tiers (Sentry), commun à l'API, au back office et à la landing.
 * Module pur, sans dépendance. Les jetons d'invitation et de réinitialisation sont dans l'URL : tout ce qui suit
 * `?` ou `#` d'une adresse part, comme les adresses e-mail, les cookies, les en-têtes, les corps et la personne.
 */
/**
 * Les SDK Sentry collectent tout par défaut (personne, cookies, en-têtes, corps, paramètres, valeurs SQL et variables
 * locales) : chaque catégorie est coupée à la source ; le nettoyage reste le second filet.
 */
export const NO_PERSONAL_DATA = {
  userInfo: false,
  cookies: false,
  httpHeaders: false,
  httpBodies: [] as never[],
  urlQueryParams: false,
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
};

const URL_TAIL =/((?:https?:\/\/|\/)[^\s?#"']*)[?#][^\s"']*/g;
const SECRET_VALUE = /\b(token|password|secret|code)=[^&\s"']+/gi;
const EMAIL = /[^\s@"'<>()]+@[^\s@"'<>()]+\.[^\s@"'<>()]+/g;
/** Valeurs citées d'un message d'erreur : ce sont des données (une base refuse « Duplicate entry 'Rakoto' »). */
const QUOTED = /'[^']*'|"[^"]*"/g;
const MAX_DEPTH = 12;
const REQUEST_DATA = new Set(['cookies', 'headers', 'data', 'query_string', 'env']);

const text = (value: string) => value.replace(URL_TAIL, '$1').replace(SECRET_VALUE, '$1=?').replace(EMAIL, '?');

function walk(value: unknown, depth: number): unknown {
  if (typeof value === 'string') return text(value);
  if (depth >= MAX_DEPTH || value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map((item) => walk(item, depth + 1));
  return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, walk(item, depth + 1)]));
}

interface Sensitive {
  message?: unknown;
  user?: unknown;
  request?: Record<string, unknown>;
  exception?: { values?: { value?: string }[] };
}

/** Réglages de confidentialité communs aux trois SDK (API, back office, landing). */
export const PRIVACY = {
  dataCollection: NO_PERSONAL_DATA,
  // En diffusion continue (réglage par défaut), le SDK ignore `beforeSendTransaction` : les traces partiraient brutes.
  traceLifecycle: 'static' as const,
  beforeSend: <T>(event: T): T => scrubTelemetry(event),
  beforeSendTransaction: <T>(event: T): T => scrubTelemetry(event),
  beforeBreadcrumb: <T>(breadcrumb: T): T => scrubTelemetry(breadcrumb),
};

/** Copie nettoyée ; l'événement d'origine n'est pas modifié. */
export function scrubTelemetry<T>(event: T): T {
  const clean = walk(event, 0) as T & Sensitive;
  delete clean.user;
  if (clean.request) clean.request = Object.fromEntries(Object.entries(clean.request).filter(([key]) => !REQUEST_DATA.has(key)));
  if (typeof clean.message === 'string') clean.message = clean.message.replace(QUOTED, '?');
  for (const thrown of clean.exception?.values ?? []) if (thrown.value) thrown.value = thrown.value.replace(QUOTED, '?');
  return clean;
}
