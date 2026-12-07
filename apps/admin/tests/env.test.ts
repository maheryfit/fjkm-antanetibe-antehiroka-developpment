import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseAdminEnv } from '../src/config/env';
import { pickLocale } from '../src/i18n/locale';

const valid = { VITE_API_BASE_PATH: '/api/v1', VITE_DEFAULT_LOCALE: 'mg' };

describe('configuration du back office', () => {
  it('lit un environnement complet', () => {
    expect(parseAdminEnv(valid)).toMatchObject({ apiBasePath: '/api/v1', defaultLocale: 'mg' });
  });
  it('donne des valeurs sûres au canal, à la pulsation et au cache', () => {
    expect(parseAdminEnv(valid)).toMatchObject({ authChannelName: 'fjkm-auth', heartbeatSeconds: 60, queryStaleSeconds: 30 });
    expect(() => parseAdminEnv({ ...valid, VITE_AUTH_HEARTBEAT_SECONDS: '0' })).toThrow(/VITE_AUTH_HEARTBEAT_SECONDS/);
  });
  it('exige le chemin de l’API', () => {
    expect(() => parseAdminEnv({ VITE_DEFAULT_LOCALE: 'mg' })).toThrow(/VITE_API_BASE_PATH/);
  });
  it.each(['http://api.test/api/v1', '//api.test/api/v1'])('refuse une autre origine : %s', (path) => {
    expect(() => parseAdminEnv({ ...valid, VITE_API_BASE_PATH: path })).toThrow(/VITE_API_BASE_PATH/);
  });
  it('.env.example liste les variables de SETUP.md §4.3', () => {
    const read = (path: string) => readFileSync(`${__dirname}/${path}`, 'utf8').replaceAll('\r', '');
    const section = read('../../../SETUP.md').split('### 4.3')[1]?.split('### 4.4')[0] ?? '';
    const documented = section
      .split('\n')
      .filter((line) => line.startsWith('|'))
      .flatMap((line) => [...(line.split('|')[1] ?? '').matchAll(/`([A-Z][A-Z0-9_]+)`/g)].map((m) => m[1]));
    const listed = read('../.env.example')
      .split('\n')
      .flatMap((line) => /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1] ?? []);
    expect(listed.sort()).toEqual(documented.sort());
  });
});

describe('langue de l’interface', () => {
  it('suit le navigateur', () => {
    expect(pickLocale(['fr-CA', 'en'], 'mg')).toBe('fr');
  });
  it('ignore une langue sans messages', () => {
    expect(pickLocale(['xx', 'en-US'], 'mg')).toBe('en');
  });
  it('retombe sur la langue par défaut', () => {
    expect(pickLocale(['xx'], 'mg')).toBe('mg');
  });
});
