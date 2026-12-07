import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config/env.js';
import { validEnv } from '../helpers/config.js';

const load = (overrides: Record<string, string | undefined>) => loadConfig({ ...validEnv, ...overrides });

function errorMessageFor(overrides: Record<string, string>): string {
  try {
    load(overrides);
  } catch (error) {
    return (error as Error).message;
  }
  throw new Error('la configuration aurait dû être refusée');
}

describe('configuration', () => {
  it('accepte un environnement complet et le gèle', () => {
    const config = load({});
    expect(config.http.port).toBe(4000);
    expect(Object.isFrozen(config.db)).toBe(true);
  });
  it('signale la variable manquante', () => {
    expect(() => load({ DB_HOST: undefined })).toThrow(/DB_HOST/);
  });
  it('signale toutes les variables fautives en une fois', () => {
    const message = errorMessageFor({ DB_HOST: '', API_PORT: 'abc', JWT_SECRETS: 'short' });
    expect(message).toMatch(/DB_HOST/);
    expect(message).toMatch(/API_PORT/);
    expect(message).toMatch(/JWT_SECRETS/);
  });
  it('refuse CHANGE_ME hors local', () => {
    expect(() => load({ APP_ENV: 'staging', DB_PASSWORD: 'CHANGE_ME' })).toThrow(/CHANGE_ME/);
    expect(load({ APP_ENV: 'local', DB_PASSWORD: 'CHANGE_ME' }).db.password).toBe('CHANGE_ME');
  });
  it.each(['COOKIE_SECURE', 'DB_LOG_QUERIES', 'LOG_PRETTY', 'SEED_DEMO', 'API_DOCS_ENABLED'])('refuse %s dangereux en production', (name) => {
    const unsafe = name === 'COOKIE_SECURE' ? 'false' : 'true';
    expect(() => load({ APP_ENV: 'production', COOKIE_SECURE: 'true', [name]: unsafe })).toThrow(new RegExp(name));
  });
  it('refuse un secret trop court', () => {
    expect(() => load({ JWT_SECRETS: 'short' })).toThrow(/JWT_SECRETS/);
    expect(() => load({ CSRF_SECRET: 'short' })).toThrow(/CSRF_SECRET/);
  });
  it('borne les nombres', () => {
    expect(() => load({ API_PORT: '70000' })).toThrow(/API_PORT/);
  });
  it('nettoie un .env édité sous Windows', () => {
    expect(load({ ALLOWED_ORIGINS: ' http://a.test , http://b.test,\r' }).security.allowedOrigins).toEqual([
      'http://a.test',
      'http://b.test',
    ]);
    expect(load({ DB_HOST: 'db.test\r' }).db.host).toBe('db.test');
  });
  it('traite une valeur vide comme absente', () => {
    expect(load({ DB_POOL_MAX: '' }).db.poolMax).toBe(10);
  });
  it('exige une langue par défaut bien formée', () => {
    expect(load({}).i18n.defaultLocale).toBe('mg');
    expect(() => load({ DEFAULT_LOCALE: undefined })).toThrow(/DEFAULT_LOCALE/);
    expect(() => load({ DEFAULT_LOCALE: 'MG_mg' })).toThrow(/DEFAULT_LOCALE/);
  });
  it.each(['staging', 'production'])('refuse la récupération de clé publique MySQL en %s', (env) => {
    expect(() => load({ APP_ENV: env, COOKIE_SECURE: 'true', DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' })).toThrow(
      /DB_ALLOW_PUBLIC_KEY_RETRIEVAL/,
    );
  });
  it('ne l’autorise qu’à la demande en local et en test', () => {
    expect(load({}).db.allowPublicKeyRetrieval).toBe(false);
    expect(load({ APP_ENV: 'local', DB_ALLOW_PUBLIC_KEY_RETRIEVAL: 'true' }).db.allowPublicKeyRetrieval).toBe(true);
  });
  it('ne répète jamais une valeur fautive', () => {
    expect(errorMessageFor({ JWT_SECRETS: 'secret-value-x' })).not.toContain('secret-value-x');
  });
});
