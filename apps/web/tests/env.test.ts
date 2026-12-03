import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { parseWebEnv } from '../src/config/env';

const valid = {
  API_INTERNAL_URL: 'http://api.test/api/v1',
  REVALIDATE_SECRET: 'test-only-secret',
  NEXT_PUBLIC_SITE_URL: 'http://web.test',
  NEXT_PUBLIC_DEFAULT_LOCALE: 'mg',
};

describe('configuration de la landing', () => {
  it('lit un environnement complet', () => {
    expect(parseWebEnv(valid)).toMatchObject({ apiInternalUrl: valid.API_INTERNAL_URL, port: 3000, defaultLocale: 'mg' });
  });
  it('exige le secret de revalidation', () => {
    expect(() => parseWebEnv({ ...valid, REVALIDATE_SECRET: '' })).toThrow(/REVALIDATE_SECRET/);
  });
  it('refuse une langue sans messages d’interface', () => {
    expect(() => parseWebEnv({ ...valid, NEXT_PUBLIC_DEFAULT_LOCALE: 'xx' })).toThrow(/NEXT_PUBLIC_DEFAULT_LOCALE/);
  });
  it('.env.example liste les variables de SETUP.md §4.2, hors variables de CI', () => {
    const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8').split(/\r?\n/);
    const section = read('../../../SETUP.md').join('\n').split('### 4.2')[1]?.split('### 4.3')[0] ?? '';
    const documented = section
      .split('\n')
      .filter((line) => line.startsWith('|') && !line.includes('CI uniquement'))
      .flatMap((line) => [...(line.split('|')[1] ?? '').matchAll(/`([A-Z][A-Z0-9_]+)`/g)].map((m) => m[1]));
    const listed = read('../.env.example').flatMap((line) => /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1] ?? []);
    expect(listed.sort()).toEqual(documented.sort());
  });
});
