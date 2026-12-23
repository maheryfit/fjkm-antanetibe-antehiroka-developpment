import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LOCALE_CODE } from '@fjkm/contracts';
import { z } from 'zod';
import { defaults } from './defaults.js';

// Même profondeur depuis src/config et dist/config.
const API_ROOT = fileURLToPath(new URL('../../', import.meta.url));

export class ConfigError extends Error {}

const MIN_SECRET_BYTES = 32;
const MAX_PORT = 65_535;

const required = z.string().min(1);
const port = z.coerce.number().int().min(1).max(MAX_PORT);
const integer = (fallback: number, min: number, max = Number.MAX_SAFE_INTEGER) =>
  z.coerce.number().int().min(min).max(max).default(fallback);
const flag = (fallback: 'true' | 'false') =>
  z
    .enum(['true', 'false'])
    .default(fallback)
    .transform((value) => value === 'true');
const split = (value: string) =>
  value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
const url = z.url({ protocol: /^https?$/ });

const ACCOUNT_UNREADABLE = 'clé de compte de service illisible (base64 d’un JSON avec client_email et private_key)';
const accountSchema = z.object({ client_email: z.string().min(3), private_key: z.string().min(20), token_uri: z.string().optional() });
/** La clé est décodée une fois ; aucun message d'erreur ne reprend la valeur reçue. */
const serviceAccount = z
  .string()
  .transform((value, ctx) => {
    try {
      const found = accountSchema.safeParse(JSON.parse(Buffer.from(value, 'base64').toString('utf8')));
      if (found.success) return found.data;
    } catch {
      // Base64 ou JSON illisible : même message sûr ci-dessous.
    }
    ctx.addIssue({ code: 'custom', message: ACCOUNT_UNREADABLE });
    return z.NEVER;
  });
const eventName = (fallback: string) => z.string().regex(/^[a-z][a-z0-9_]{0,39}$/, 'nom en minuscules, chiffres et _').default(fallback);
const positive = (fallback: number) => integer(fallback, 1);
const isOrigin = (value: string) => URL.canParse(value) && new URL(value).origin === value;
const longEnough = (value: string) => Buffer.byteLength(value) >= MIN_SECRET_BYTES;
const tooShort = `au moins ${MIN_SECRET_BYTES} octets par secret`;

const schema = z.object({
  APP_ENV: z.enum(['local', 'test', 'staging', 'production']),
  NODE_ENV: z.enum(['development', 'production', 'test']),
  API_HOST: z.string().default(defaults.API_HOST),
  API_PORT: port,
  API_BASE_PATH: z.string().regex(/^(\/[\w-]+)+$/, 'chemin attendu, sans barre finale'),
  API_PUBLIC_URL: url,
  TRUST_PROXY: integer(defaults.TRUST_PROXY, 0),
  BODY_LIMIT_BYTES: integer(defaults.BODY_LIMIT_BYTES, 1),
  REQUEST_TIMEOUT_MS: integer(defaults.REQUEST_TIMEOUT_MS, 1),
  READY_TIMEOUT_MS: integer(defaults.READY_TIMEOUT_MS, 1),
  APP_VERSION: z.string().default(defaults.APP_VERSION),
  APP_COMMIT: z.string().default(defaults.APP_COMMIT),
  APP_BUILT_AT: z.string().default(''),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal', 'silent']).default(defaults.LOG_LEVEL),
  LOG_PRETTY: flag('false'),
  DB_LOG_QUERIES: flag('false'),
  ADMIN_PUBLIC_URL: url,
  WEB_PUBLIC_URL: url,
  ALLOWED_ORIGINS: required
    .transform(split)
    .refine((items) => items.length > 0 && items.every(isOrigin), 'origines exactes attendues (sans chemin ni barre finale)'),
  // Liste blanche exacte : ni joker, ni chemin, ni « null » (AUTH §9.2).
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform(split)
    .refine((items) => items.every(isOrigin), 'origines exactes attendues (sans joker, chemin ni barre finale)'),
  CORS_MAX_AGE_SECONDS: integer(defaults.CORS_MAX_AGE_SECONDS, 1, 86_400),
  DB_HOST: required,
  DB_PORT: port,
  DB_NAME: required,
  DB_USER: required,
  DB_PASSWORD: required,
  DB_MIGRATION_USER: z.string().optional(),
  DB_MIGRATION_PASSWORD: z.string().optional(),
  DB_POOL_MAX: integer(defaults.DB_POOL_MAX, 1),
  DB_CONNECT_TIMEOUT_MS: integer(defaults.DB_CONNECT_TIMEOUT_MS, 1),
  DB_SSL: flag('false'),
  DB_ALLOW_PUBLIC_KEY_RETRIEVAL: flag('false'),
  DEFAULT_LOCALE: z.string().regex(LOCALE_CODE, 'code de langue BCP 47 attendu'),
  JWT_SECRETS: required
    .transform(split)
    .refine((items) => items.length > 0 && items.every(longEnough), tooShort),
  JWT_ISSUER: required,
  JWT_AUDIENCE: required,
  COOKIE_SECURE: flag('true'),
  CSRF_SECRET: required.refine(longEnough, tooShort),
  ACCESS_TOKEN_TTL_SECONDS: positive(defaults.ACCESS_TOKEN_TTL_SECONDS),
  SESSION_IDLE_MINUTES: positive(defaults.SESSION_IDLE_MINUTES),
  SESSION_ABSOLUTE_HOURS: positive(defaults.SESSION_ABSOLUTE_HOURS),
  REMEMBER_DAYS: positive(defaults.REMEMBER_DAYS),
  SESSION_IDLE_DAYS_REMEMBER: positive(defaults.SESSION_IDLE_DAYS_REMEMBER),
  REFRESH_REUSE_GRACE_SECONDS: integer(defaults.REFRESH_REUSE_GRACE_SECONDS, 0),
  COOKIE_ACCESS_NAME: z.string().default(defaults.COOKIE_ACCESS_NAME),
  COOKIE_REFRESH_NAME: z.string().default(defaults.COOKIE_REFRESH_NAME),
  COOKIE_REFRESH_PATH: z.string().startsWith('/').default(defaults.COOKIE_REFRESH_PATH),
  COOKIE_SAMESITE: z.enum(['strict', 'lax']).default('strict'),
  ARGON2_MEMORY_KIB: integer(defaults.ARGON2_MEMORY_KIB, 1024),
  ARGON2_TIME_COST: integer(defaults.ARGON2_TIME_COST, 2),
  ARGON2_PARALLELISM: positive(defaults.ARGON2_PARALLELISM),
  PASSWORD_MIN_LENGTH: integer(defaults.PASSWORD_MIN_LENGTH, 8, 128),
  PASSWORD_HISTORY: integer(defaults.PASSWORD_HISTORY, 0, 24),
  PASSWORD_BREACH_CHECK: flag('false'),
  LOGIN_MAX_ATTEMPTS: positive(defaults.LOGIN_MAX_ATTEMPTS),
  LOGIN_LOCK_BASE_SECONDS: positive(defaults.LOGIN_LOCK_BASE_SECONDS),
  LOGIN_LOCK_MAX_SECONDS: positive(defaults.LOGIN_LOCK_MAX_SECONDS),
  LOGIN_ATTEMPT_RESET_MINUTES: positive(defaults.LOGIN_ATTEMPT_RESET_MINUTES),
  RESET_TOKEN_TTL_MINUTES: positive(defaults.RESET_TOKEN_TTL_MINUTES),
  INVITE_TOKEN_TTL_HOURS: positive(defaults.INVITE_TOKEN_TTL_HOURS),
  RATE_LIMIT_AUTH_MAX: positive(defaults.RATE_LIMIT_AUTH_MAX),
  RATE_LIMIT_AUTH_WINDOW_SECONDS: positive(defaults.RATE_LIMIT_AUTH_WINDOW_SECONDS),
  RATE_LIMIT_PRIVATE_MAX: positive(defaults.RATE_LIMIT_PRIVATE_MAX),
  RATE_LIMIT_PRIVATE_WINDOW_SECONDS: positive(defaults.RATE_LIMIT_PRIVATE_WINDOW_SECONDS),
  SMTP_HOST: required,
  SMTP_PORT: port,
  SMTP_SECURE: flag('false'),
  SMTP_USER: z.string().optional(),
  SMTP_PASSWORD: z.string().optional(),
  MAIL_FROM: required,
  STORAGE_LOCAL_DIR: z.string().min(1).default(defaults.STORAGE_LOCAL_DIR),
  UPLOAD_MAX_BYTES: positive(defaults.UPLOAD_MAX_BYTES),
  // Liste fermée : le SVG, qui peut porter du script, n'est pas configurable.
  UPLOAD_ALLOWED_MIME: z
    .string()
    .default(defaults.UPLOAD_ALLOWED_MIME)
    .transform(split)
    .pipe(z.array(z.enum(['image/jpeg', 'image/png', 'image/webp'])).min(1)),
  IMAGE_MAX_WIDTH: integer(defaults.IMAGE_MAX_WIDTH, 10, 9999),
  IMAGE_MAX_PIXELS: positive(defaults.IMAGE_MAX_PIXELS),
  IMAGE_QUALITY: integer(defaults.IMAGE_QUALITY, 1, 100),
  IMAGE_VARIANT_WIDTHS: z
    .string()
    .default(defaults.IMAGE_VARIANT_WIDTHS)
    .transform(split)
    .pipe(z.array(z.coerce.number<string>().int().min(10).max(9999))),
  RATE_LIMIT_ACTIONS_MAX: positive(defaults.RATE_LIMIT_ACTIONS_MAX),
  RATE_LIMIT_ACTIONS_WINDOW_SECONDS: positive(defaults.RATE_LIMIT_ACTIONS_WINDOW_SECONDS),
  RATE_LIMIT_UPLOAD_MAX: positive(defaults.RATE_LIMIT_UPLOAD_MAX),
  RATE_LIMIT_UPLOAD_WINDOW_SECONDS: positive(defaults.RATE_LIMIT_UPLOAD_WINDOW_SECONDS),
  STORAGE_PUBLIC_BASE_URL: url,
  REVALIDATE_URL: url,
  REVALIDATE_SECRET: required,
  REVALIDATE_TIMEOUT_MS: positive(defaults.REVALIDATE_TIMEOUT_MS),
  API_DOCS_ENABLED: flag('false'),
  PUBLIC_MAX_AGE_SECONDS: integer(defaults.PUBLIC_MAX_AGE_SECONDS, 0),
  PUBLIC_STALE_SECONDS: integer(defaults.PUBLIC_STALE_SECONDS, 0),
  RATE_LIMIT_PUBLIC_MAX: positive(defaults.RATE_LIMIT_PUBLIC_MAX),
  RATE_LIMIT_PUBLIC_WINDOW_SECONDS: positive(defaults.RATE_LIMIT_PUBLIC_WINDOW_SECONDS),
  TRANSLATION_SERVE_OUTDATED: flag('true'),
  // 0 : aucune limite de longueur ; sinon un facteur de 1 à 10 (1,25 = 25 % de plus que la source).
  TRANSLATION_LENGTH_TOLERANCE: z.coerce.number().refine((value) => value === 0 || (value >= 1 && value <= 10), 'La tolérance vaut 0 (aucune limite) ou de 1 à 10').default(defaults.TRANSLATION_LENGTH_TOLERANCE),
  TRANSLATION_PROVIDER: z.enum(['none', 'google-web']).default('none'),
  TRANSLATION_ENDPOINT: z.url({ protocol: /^https?$/ }).default(defaults.TRANSLATION_ENDPOINT),
  TRANSLATION_TIMEOUT_MS: positive(defaults.TRANSLATION_TIMEOUT_MS),
  TRANSLATION_DAILY_CHAR_LIMIT: positive(defaults.TRANSLATION_DAILY_CHAR_LIMIT),
  TRANSLATION_MIN_INTERVAL_MS: integer(defaults.TRANSLATION_MIN_INTERVAL_MS, 0),
  TRANSLATION_BATCH_MAX: integer(defaults.TRANSLATION_BATCH_MAX, 1, 500),
  SOFT_DELETE_PURGE_DAYS: positive(defaults.SOFT_DELETE_PURGE_DAYS),
  LOG_RETENTION_DAYS_CONNECTION: positive(defaults.LOG_RETENTION_DAYS_CONNECTION),
  LOG_RETENTION_DAYS_ERRORS: positive(defaults.LOG_RETENTION_DAYS_ERRORS),
  EXPORT_MAX_ROWS: positive(defaults.EXPORT_MAX_ROWS),
  MONITOR_TARGET_WEB_URL: url.optional(),
  MONITOR_TARGET_API_URL: url.optional(),
  MONITOR_TARGET_CDN_URL: url.optional(),
  MONITOR_TARGET_DNS_HOST: z.string().optional(),
  MONITOR_TIMEOUT_MS: integer(defaults.MONITOR_TIMEOUT_MS, 1),
  JOBS_ENABLED: flag('true'),
  JOBS_TICK_SECONDS: integer(defaults.JOBS_TICK_SECONDS, 5),
  JOBS_DAILY_HOUR_UTC: integer(defaults.JOBS_DAILY_HOUR_UTC, 0, 23),
  AUDIT_RETENTION_DAYS: positive(defaults.AUDIT_RETENTION_DAYS),
  SESSION_PURGE_DAYS: positive(defaults.SESSION_PURGE_DAYS),
  TOKEN_PURGE_DAYS: positive(defaults.TOKEN_PURGE_DAYS),
  IDEMPOTENCY_TTL_HOURS: positive(defaults.IDEMPOTENCY_TTL_HOURS),
  IDEMPOTENCY_LOCK_SECONDS: positive(defaults.IDEMPOTENCY_LOCK_SECONDS),
  MONITOR_ENABLED: flag('true'),
  MONITOR_INTERVAL_SECONDS: integer(defaults.MONITOR_INTERVAL_SECONDS, 30),
  MONITOR_RETENTION_DAYS: positive(defaults.MONITOR_RETENTION_DAYS),
  MONITOR_DEFAULT_SLOW_MS: integer(defaults.MONITOR_DEFAULT_SLOW_MS, 100, 10_000),
  MONITOR_DEFAULT_UPTIME_MIN: z.coerce.number().min(90).max(100).default(defaults.MONITOR_DEFAULT_UPTIME_MIN),
  MONITOR_DEFAULT_SSL_DAYS: integer(defaults.MONITOR_DEFAULT_SSL_DAYS, 1, 90),
  // Alertes de sécurité (API-21) : rejeu d'un jeton de refresh, pic d'échecs de connexion ; envoyées aux destinataires de la supervision.
  SECURITY_ALERTS_ENABLED: flag('true'),
  SECURITY_ALERTS_INTERVAL_SECONDS: integer(defaults.SECURITY_ALERTS_INTERVAL_SECONDS, 10),
  SECURITY_ALERTS_FAILURE_WINDOW_MINUTES: positive(defaults.SECURITY_ALERTS_FAILURE_WINDOW_MINUTES),
  SECURITY_ALERTS_FAILURE_THRESHOLD: integer(defaults.SECURITY_ALERTS_FAILURE_THRESHOLD, 2),
  SECURITY_ALERTS_IP_FAILURE_THRESHOLD: integer(defaults.SECURITY_ALERTS_IP_FAILURE_THRESHOLD, 2),
  SECURITY_ALERTS_COOLDOWN_MINUTES: positive(defaults.SECURITY_ALERTS_COOLDOWN_MINUTES),
  SENTRY_DSN: url.optional(),
  SENTRY_ENVIRONMENT: z.string().default(defaults.SENTRY_ENVIRONMENT),
  SENTRY_RELEASE: z.string().default(defaults.SENTRY_RELEASE),
  SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).default(defaults.SENTRY_TRACES_SAMPLE_RATE),
  METRICS_ENABLED: flag('true'),
  METRICS_HOST: z.string().default(defaults.METRICS_HOST),
  METRICS_PORT: integer(defaults.METRICS_PORT, 1, 65_535),
  METRICS_BEARER_TOKEN: z.string().min(16).optional(),
  SEED_CONTENT: flag('false'),
  SEED_DEMO: flag('false'),
  DISPLAY_TIMEZONE: z
    .string()
    .refine((zone) => Intl.supportedValuesOf('timeZone').includes(zone) || zone === 'UTC', 'fuseau IANA attendu (ex. Indian/Antananarivo)')
    .default(defaults.DISPLAY_TIMEZONE),
  GA4_PROPERTY_ID: z.string().regex(/^[0-9]{1,20}$/, 'numéro de propriété attendu (chiffres seulement)').optional(),
  GA4_SERVICE_ACCOUNT_JSON_B64: serviceAccount.optional(),
  GA4_API_BASE_URL: url.default(defaults.GA4_API_BASE_URL),
  GA4_TOKEN_URL: url.default(defaults.GA4_TOKEN_URL),
  ANALYTICS_TIMEOUT_MS: positive(defaults.ANALYTICS_TIMEOUT_MS),
  ANALYTICS_CACHE_SECONDS: positive(defaults.ANALYTICS_CACHE_SECONDS),
  // Vide ⇒ cache en mémoire du processus. L'adresse peut porter un mot de passe : jamais journalisée.
  REDIS_URL: z.url({ protocol: /^rediss?$/ }).optional(),
  REDIS_KEY_PREFIX: z.string().regex(/^[A-Za-z0-9_-]{1,32}$/, 'lettres, chiffres, tiret et souligné seulement').default(defaults.REDIS_KEY_PREFIX),
  REDIS_CONNECT_TIMEOUT_MS: positive(defaults.REDIS_CONNECT_TIMEOUT_MS),
  ANALYTICS_CACHE_MAX_ENTRIES: integer(defaults.ANALYTICS_CACHE_MAX_ENTRIES, 1, 10_000),
  ANALYTICS_TOP_COUNTRIES: integer(defaults.ANALYTICS_TOP_COUNTRIES, 1, 50),
  ANALYTICS_TOP_BUTTONS: integer(defaults.ANALYTICS_TOP_BUTTONS, 1, 50),
  ANALYTICS_HEATMAP_PAGES: integer(defaults.ANALYTICS_HEATMAP_PAGES, 1, 50),
  ANALYTICS_REPORT_PAGE_SIZE: integer(defaults.ANALYTICS_REPORT_PAGE_SIZE, 1, 250_000),
  ANALYTICS_REPORT_MAX_PAGES: integer(defaults.ANALYTICS_REPORT_MAX_PAGES, 1, 1000),
  ANALYTICS_ASSERTION_TTL_SECONDS: integer(defaults.ANALYTICS_ASSERTION_TTL_SECONDS, 60, 3600),
  ANALYTICS_TOKEN_RENEW_MARGIN_SECONDS: integer(defaults.ANALYTICS_TOKEN_RENEW_MARGIN_SECONDS, 0, 3000),
  ANALYTICS_INSERT_CHUNK: integer(defaults.ANALYTICS_INSERT_CHUNK, 1, 5000),
  ANALYTICS_SYNC_WINDOW_DAYS: integer(defaults.ANALYTICS_SYNC_WINDOW_DAYS, 1, 60),
  ANALYTICS_SYNC_CRON: z.string().regex(/^([^ ]+ ){4}[^ ]+$/, 'expression cron à cinq champs').default(defaults.ANALYTICS_SYNC_CRON),
  ANALYTICS_BUTTON_EVENT_NAME: eventName(defaults.ANALYTICS_BUTTON_EVENT_NAME),
  ANALYTICS_BUTTON_PARAM: eventName(defaults.ANALYTICS_BUTTON_PARAM),
  SEED_IMAGES_DIR: z.string().min(1).default(defaults.SEED_IMAGES_DIR),
});

/** Espaces et retours chariot retirés ; une valeur vide compte comme absente. */
function clean(env: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(env)
      .map(([key, value]) => [key, value?.trim() ?? ''] as const)
      .filter(([, value]) => value !== ''),
  );
}

const LOOPBACK_HOSTS = ['127.0.0.1', '::1', 'localhost'];

function unsafeValues(env: Record<string, string>): string[] {
  const problems: string[] = [];
  if (env.APP_ENV !== 'local') {
    for (const [key, value] of Object.entries(env)) {
      if (value.includes('CHANGE_ME')) problems.push(`${key}: valeur d'exemple CHANGE_ME non remplacée`);
    }
  }
  // Sans TLS, la clé publique du serveur MySQL pourrait être substituée : toléré sur un poste ou en test seulement.
  if (env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true' && env.APP_ENV !== 'local' && env.APP_ENV !== 'test') {
    problems.push('DB_ALLOW_PUBLIC_KEY_RETRIEVAL: autorisé seulement avec APP_ENV=local ou test');
  }
  // Les préfixes __Host- et __Secure- sont refusés par le navigateur sans l'attribut Secure.
  for (const key of ['COOKIE_ACCESS_NAME', 'COOKIE_REFRESH_NAME']) {
    if (env[key]?.startsWith('__') && env.COOKIE_SECURE === 'false') problems.push(`${key}: préfixe impossible sans COOKIE_SECURE=true`);
  }
  // Sans l'un des deux, aucune synchronisation n'est possible : mieux vaut le dire au démarrage.
  if (Boolean(env.GA4_PROPERTY_ID) !== Boolean(env.GA4_SERVICE_ACCOUNT_JSON_B64)) {
    problems.push('GA4_PROPERTY_ID et GA4_SERVICE_ACCOUNT_JSON_B64 vont ensemble : les deux, ou aucun');
  }
  // Les métriques décrivent le fonctionnement interne : ouvertes au réseau, elles exigent un jeton.
  const local = !env.METRICS_HOST || LOOPBACK_HOSTS.includes(env.METRICS_HOST);
  if (!local && env.METRICS_ENABLED !== 'false' && !env.METRICS_BEARER_TOKEN) {
    problems.push('METRICS_BEARER_TOKEN: obligatoire quand METRICS_HOST ouvre les métriques au réseau');
  }
  if (env.PASSWORD_BREACH_CHECK === 'true') problems.push('PASSWORD_BREACH_CHECK: contrôle pas encore disponible, laisser false');
  if (env.APP_ENV === 'production') {
    if (!env.COOKIE_ACCESS_NAME?.startsWith('__Host-')) problems.push('COOKIE_ACCESS_NAME: préfixe __Host- obligatoire en production');
    if (!env.COOKIE_REFRESH_NAME?.startsWith('__Secure-')) problems.push('COOKIE_REFRESH_NAME: préfixe __Secure- obligatoire en production');
    if (env.COOKIE_SAMESITE && env.COOKIE_SAMESITE !== 'strict') problems.push('COOKIE_SAMESITE: strict obligatoire en production');
    if (env.COOKIE_SECURE === 'false') problems.push('COOKIE_SECURE: doit valoir true en production');
    if (env.CORS_ORIGINS) problems.push('CORS_ORIGINS: doit rester vide en production (l’admin est de même origine)');
    for (const key of ['DB_LOG_QUERIES', 'LOG_PRETTY', 'SEED_DEMO', 'API_DOCS_ENABLED']) {
      if (env[key] === 'true') problems.push(`${key}: interdit en production`);
    }
  }
  return problems;
}

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

/** La clé du compte de service est lisible (`credentials`) mais jamais énumérée : ni `JSON.stringify`, ni journal ne la reprend. */
function analytics(e: z.output<typeof schema>) {
  const result: {
    configured: boolean;
    propertyId: string | undefined;
    apiBaseUrl: string;
    tokenUrl: string;
    timeoutMs: number;
    cacheSeconds: number;
    cacheMaxEntries: number;
    topCountries: number;
    topButtons: number;
    heatmapPages: number;
    reportPageSize: number;
    reportMaxPages: number;
    assertionTtlSeconds: number;
    tokenRenewMarginSeconds: number;
    insertChunk: number;
    lockName: string;
    stateKey: string;
    otherLabel: string;
    syncWindowDays: number;
    syncCron: string;
    buttonEvent: string;
    buttonParam: string;
    credentials?: { clientEmail: string; privateKey: string; tokenUri: string };
  } = {
    configured: Boolean(e.GA4_PROPERTY_ID && e.GA4_SERVICE_ACCOUNT_JSON_B64),
    propertyId: e.GA4_PROPERTY_ID,
    apiBaseUrl: e.GA4_API_BASE_URL,
    tokenUrl: e.GA4_TOKEN_URL,
    timeoutMs: e.ANALYTICS_TIMEOUT_MS,
    cacheSeconds: e.ANALYTICS_CACHE_SECONDS,
    cacheMaxEntries: e.ANALYTICS_CACHE_MAX_ENTRIES,
    topCountries: e.ANALYTICS_TOP_COUNTRIES,
    topButtons: e.ANALYTICS_TOP_BUTTONS,
    heatmapPages: e.ANALYTICS_HEATMAP_PAGES,
    reportPageSize: e.ANALYTICS_REPORT_PAGE_SIZE,
    reportMaxPages: e.ANALYTICS_REPORT_MAX_PAGES,
    assertionTtlSeconds: e.ANALYTICS_ASSERTION_TTL_SECONDS,
    tokenRenewMarginSeconds: e.ANALYTICS_TOKEN_RENEW_MARGIN_SECONDS,
    insertChunk: e.ANALYTICS_INSERT_CHUNK,
    lockName: defaults.ANALYTICS_LOCK_NAME,
    stateKey: defaults.ANALYTICS_STATE_KEY,
    otherLabel: defaults.ANALYTICS_OTHER_LABEL,
    syncWindowDays: e.ANALYTICS_SYNC_WINDOW_DAYS,
    syncCron: e.ANALYTICS_SYNC_CRON,
    buttonEvent: e.ANALYTICS_BUTTON_EVENT_NAME,
    buttonParam: e.ANALYTICS_BUTTON_PARAM,
  };
  const account = e.GA4_SERVICE_ACCOUNT_JSON_B64;
  if (!account) return result;
  const credentials = Object.freeze({ clientEmail: account.client_email, privateKey: account.private_key, tokenUri: account.token_uri ?? e.GA4_TOKEN_URL });
  return Object.defineProperty(result, 'credentials', { value: credentials, enumerable: false });
}

function shape(e: z.output<typeof schema>) {
  return {
    app: { env: e.APP_ENV, nodeEnv: e.NODE_ENV, displayTimezone: e.DISPLAY_TIMEZONE },
    http: {
      host: e.API_HOST,
      port: e.API_PORT,
      basePath: e.API_BASE_PATH,
      publicUrl: e.API_PUBLIC_URL,
      trustProxy: e.TRUST_PROXY,
      bodyLimitBytes: e.BODY_LIMIT_BYTES,
      requestTimeoutMs: e.REQUEST_TIMEOUT_MS,
      readyTimeoutMs: e.READY_TIMEOUT_MS,
    },
    log: { level: e.LOG_LEVEL, pretty: e.LOG_PRETTY },
    i18n: { defaultLocale: e.DEFAULT_LOCALE },
    db: {
      host: e.DB_HOST,
      port: e.DB_PORT,
      name: e.DB_NAME,
      user: e.DB_USER,
      password: e.DB_PASSWORD,
      migrationUser: e.DB_MIGRATION_USER,
      migrationPassword: e.DB_MIGRATION_PASSWORD,
      poolMax: e.DB_POOL_MAX,
      connectTimeoutMs: e.DB_CONNECT_TIMEOUT_MS,
      ssl: e.DB_SSL,
      allowPublicKeyRetrieval: e.DB_ALLOW_PUBLIC_KEY_RETRIEVAL,
      logQueries: e.DB_LOG_QUERIES,
    },
    security: {
      allowedOrigins: e.ALLOWED_ORIGINS,
      corsOrigins: e.CORS_ORIGINS,
      corsMaxAgeSeconds: e.CORS_MAX_AGE_SECONDS,
      corsMethods: defaults.CORS_METHODS,
      corsAllowedHeaders: defaults.CORS_ALLOWED_HEADERS,
      corsExposedHeaders: defaults.CORS_EXPOSED_HEADERS,
      jwtSecrets: e.JWT_SECRETS,
      jwtIssuer: e.JWT_ISSUER,
      jwtAudience: e.JWT_AUDIENCE,
      csrfSecret: e.CSRF_SECRET,
      cookieSecure: e.COOKIE_SECURE,
    },
    urls: { admin: e.ADMIN_PUBLIC_URL, web: e.WEB_PUBLIC_URL },
    mail: {
      host: e.SMTP_HOST,
      port: e.SMTP_PORT,
      secure: e.SMTP_SECURE,
      user: e.SMTP_USER,
      password: e.SMTP_PASSWORD,
      from: e.MAIL_FROM,
    },
    auth: {
      accessTtlSeconds: e.ACCESS_TOKEN_TTL_SECONDS,
      idleMinutes: e.SESSION_IDLE_MINUTES,
      absoluteHours: e.SESSION_ABSOLUTE_HOURS,
      rememberDays: e.REMEMBER_DAYS,
      idleDaysRemember: e.SESSION_IDLE_DAYS_REMEMBER,
      reuseGraceSeconds: e.REFRESH_REUSE_GRACE_SECONDS,
      cookie: {
        accessName: e.COOKIE_ACCESS_NAME,
        refreshName: e.COOKIE_REFRESH_NAME,
        refreshPath: e.COOKIE_REFRESH_PATH,
        sameSite: e.COOKIE_SAMESITE,
        secure: e.COOKIE_SECURE,
      },
      argon2: { memoryKib: e.ARGON2_MEMORY_KIB, timeCost: e.ARGON2_TIME_COST, parallelism: e.ARGON2_PARALLELISM },
      passwordMinLength: e.PASSWORD_MIN_LENGTH,
      passwordHistory: e.PASSWORD_HISTORY,
      lock: {
        maxAttempts: e.LOGIN_MAX_ATTEMPTS,
        baseSeconds: e.LOGIN_LOCK_BASE_SECONDS,
        maxSeconds: e.LOGIN_LOCK_MAX_SECONDS,
        resetMinutes: e.LOGIN_ATTEMPT_RESET_MINUTES,
      },
      resetTtlMinutes: e.RESET_TOKEN_TTL_MINUTES,
      inviteTtlHours: e.INVITE_TOKEN_TTL_HOURS,
    },
    rate: {
      auth: { max: e.RATE_LIMIT_AUTH_MAX, windowSeconds: e.RATE_LIMIT_AUTH_WINDOW_SECONDS },
      private: { max: e.RATE_LIMIT_PRIVATE_MAX, windowSeconds: e.RATE_LIMIT_PRIVATE_WINDOW_SECONDS },
      upload: { max: e.RATE_LIMIT_UPLOAD_MAX, windowSeconds: e.RATE_LIMIT_UPLOAD_WINDOW_SECONDS },
      actions: { max: e.RATE_LIMIT_ACTIONS_MAX, windowSeconds: e.RATE_LIMIT_ACTIONS_WINDOW_SECONDS },
      public: { max: e.RATE_LIMIT_PUBLIC_MAX, windowSeconds: e.RATE_LIMIT_PUBLIC_WINDOW_SECONDS },
    },
    // Relatif au dossier de l'API (et non au dossier de lancement).
    storage: { localDir: resolve(API_ROOT, e.STORAGE_LOCAL_DIR), publicBaseUrl: e.STORAGE_PUBLIC_BASE_URL },
    upload: {
      maxBytes: e.UPLOAD_MAX_BYTES,
      allowedTypes: e.UPLOAD_ALLOWED_MIME,
      maxWidth: e.IMAGE_MAX_WIDTH,
      maxPixels: e.IMAGE_MAX_PIXELS,
      quality: e.IMAGE_QUALITY,
      variantWidths: e.IMAGE_VARIANT_WIDTHS,
    },
    docs: { enabled: e.API_DOCS_ENABLED },
    publicApi: { maxAgeSeconds: e.PUBLIC_MAX_AGE_SECONDS, staleSeconds: e.PUBLIC_STALE_SECONDS },
    translation: {
      serveOutdated: e.TRANSLATION_SERVE_OUTDATED,
      lengthTolerance: e.TRANSLATION_LENGTH_TOLERANCE,
      provider: e.TRANSLATION_PROVIDER,
      endpoint: e.TRANSLATION_ENDPOINT,
      timeoutMs: e.TRANSLATION_TIMEOUT_MS,
      dailyCharLimit: e.TRANSLATION_DAILY_CHAR_LIMIT,
      minIntervalMs: e.TRANSLATION_MIN_INTERVAL_MS,
      batchMax: e.TRANSLATION_BATCH_MAX,
      cooldownSeconds: defaults.TRANSLATION_COOLDOWN_SECONDS,
      requestMaxChars: defaults.TRANSLATION_REQUEST_MAX_CHARS,
    },
    retention: { softDeleteDays: e.SOFT_DELETE_PURGE_DAYS, connectionLogDays: e.LOG_RETENTION_DAYS_CONNECTION, errorLogDays: e.LOG_RETENTION_DAYS_ERRORS, monitorDays: e.MONITOR_RETENTION_DAYS, auditDays: e.AUDIT_RETENTION_DAYS, sessionDays: e.SESSION_PURGE_DAYS, tokenDays: e.TOKEN_PURGE_DAYS },
    idempotency: { ttlHours: e.IDEMPOTENCY_TTL_HOURS, lockSeconds: e.IDEMPOTENCY_LOCK_SECONDS },
    jobs: { enabled: e.JOBS_ENABLED, tickSeconds: e.JOBS_TICK_SECONDS, dailyHourUtc: e.JOBS_DAILY_HOUR_UTC },
    sentry: { dsn: e.SENTRY_DSN, environment: e.SENTRY_ENVIRONMENT, release: e.SENTRY_RELEASE, tracesSampleRate: e.SENTRY_TRACES_SAMPLE_RATE },
    redis: { url: e.REDIS_URL, keyPrefix: e.REDIS_KEY_PREFIX, connectTimeoutMs: e.REDIS_CONNECT_TIMEOUT_MS },
    metrics: { enabled: e.METRICS_ENABLED, host: e.METRICS_HOST, port: e.METRICS_PORT, token: e.METRICS_BEARER_TOKEN },
    exports: { maxRows: e.EXPORT_MAX_ROWS },
    revalidate: { url: e.REVALIDATE_URL, secret: e.REVALIDATE_SECRET, timeoutMs: e.REVALIDATE_TIMEOUT_MS },
    monitor: {
      targets: {
        web: e.MONITOR_TARGET_WEB_URL,
        api: e.MONITOR_TARGET_API_URL,
        cdn: e.MONITOR_TARGET_CDN_URL,
        dns: e.MONITOR_TARGET_DNS_HOST,
      },
      enabled: e.MONITOR_ENABLED,
      intervalSeconds: e.MONITOR_INTERVAL_SECONDS,
      timeoutMs: e.MONITOR_TIMEOUT_MS,
      slowMs: e.MONITOR_DEFAULT_SLOW_MS,
      uptimeMin: e.MONITOR_DEFAULT_UPTIME_MIN,
      sslDays: e.MONITOR_DEFAULT_SSL_DAYS,
    },
    securityAlerts: {
      enabled: e.SECURITY_ALERTS_ENABLED,
      intervalSeconds: e.SECURITY_ALERTS_INTERVAL_SECONDS,
      failureWindowMinutes: e.SECURITY_ALERTS_FAILURE_WINDOW_MINUTES,
      failureThreshold: e.SECURITY_ALERTS_FAILURE_THRESHOLD,
      ipFailureThreshold: e.SECURITY_ALERTS_IP_FAILURE_THRESHOLD,
      cooldownMinutes: e.SECURITY_ALERTS_COOLDOWN_MINUTES,
    },
    analytics: analytics(e),
    seed: { content: e.SEED_CONTENT, demo: e.SEED_DEMO, imagesDir: resolve(API_ROOT, e.SEED_IMAGES_DIR) },
    version: { version: e.APP_VERSION, commit: e.APP_COMMIT, builtAt: e.APP_BUILT_AT },
  };
}

export type Config = ReturnType<typeof shape>;

/** Valide l'environnement ; l'erreur nomme toutes les variables fautives sans répéter leurs valeurs. */
export function loadConfig(env: Record<string, string | undefined>): Config {
  const cleaned = clean(env);
  const parsed = schema.safeParse(cleaned);
  const problems = [
    ...(parsed.error?.issues.map((issue) => `${String(issue.path[0])}: ${issue.message}`) ?? []),
    ...unsafeValues(cleaned),
  ];
  if (!parsed.success || problems.length > 0) {
    throw new ConfigError(`Configuration invalide :\n- ${problems.join('\n- ')}`);
  }
  return deepFreeze(shape(parsed.data));
}
