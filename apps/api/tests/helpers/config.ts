import { loadConfig, type Config } from '../../src/config/env.js';

/** Environnement valide de test ; aucune valeur n'est réelle. */
export const validEnv: Record<string, string> = {
  APP_ENV: 'test',
  DEFAULT_LOCALE: 'mg',
  NODE_ENV: 'test',
  API_PORT: '4000',
  API_BASE_PATH: '/api/v1',
  API_PUBLIC_URL: 'http://api.test',
  ADMIN_PUBLIC_URL: 'http://admin.test',
  WEB_PUBLIC_URL: 'http://web.test',
  ALLOWED_ORIGINS: 'http://admin.test',
  DB_HOST: 'db.test',
  DB_PORT: '3306',
  DB_NAME: 'fjkm_test',
  DB_USER: 'fjkm_test',
  DB_PASSWORD: 'test-only-password',
  JWT_SECRETS: 'test-only-jwt-secret-of-32-bytes-or-more',
  JWT_ISSUER: 'fjkm-api',
  JWT_AUDIENCE: 'fjkm-admin',
  COOKIE_SECURE: 'false',
  CSRF_SECRET: 'test-only-csrf-secret-of-32-bytes-or-more',
  SMTP_HOST: 'smtp.test',
  SMTP_PORT: '1025',
  MAIL_FROM: 'FJKM <no-reply@example.org>',
  STORAGE_PUBLIC_BASE_URL: 'http://api.test/api/v1/public/media',
  REVALIDATE_URL: 'http://web.test/api/revalidate',
  REVALIDATE_SECRET: 'test-only-revalidate-secret',
  LOG_LEVEL: 'silent',
  // coût minimal pour des tests rapides
  ARGON2_MEMORY_KIB: '1024',
};

export const testConfig = (overrides: Record<string, string> = {}): Config => loadConfig({ ...validEnv, ...overrides });

/** Image MySQL des tests d'intégration ; repli 8.4 par TEST_MYSQL_IMAGE (risque R2). */
export const testDbImage = process.env.TEST_MYSQL_IMAGE ?? 'mysql:9.7';
/** Image Redis du test du cache partagé : la même que le compose de développement. */
export const testRedisImage = process.env.TEST_REDIS_IMAGE ?? 'redis:7.4-alpine';
