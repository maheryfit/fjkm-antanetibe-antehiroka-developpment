/** Valeurs métier par défaut, non sensibles (SETUP.md §4.1), surchargeables par variable d'environnement. */
export const defaults = {
  API_HOST: '0.0.0.0',
  TRUST_PROXY: 0,
  LOG_LEVEL: 'info',
  BODY_LIMIT_BYTES: 1_048_576,
  REQUEST_TIMEOUT_MS: 30_000,
  READY_TIMEOUT_MS: 2_000,
  APP_VERSION: 'dev',
  APP_COMMIT: 'unknown',
  DB_POOL_MAX: 10,
  DB_CONNECT_TIMEOUT_MS: 10_000,
  MONITOR_TIMEOUT_MS: 10_000,
  MONITOR_DEFAULT_SLOW_MS: 1_000,
  MONITOR_DEFAULT_UPTIME_MIN: 99.5,
  MONITOR_DEFAULT_SSL_DAYS: 14,
} as const;
