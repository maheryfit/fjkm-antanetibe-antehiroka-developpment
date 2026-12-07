import { describe, expect, it } from 'vitest';
import { safeNext } from '../src/auth/next-path';

describe('safeNext', () => {
  it.each(['/', '/users', '/roles?tab=1'])('garde un chemin connu : %s', (path) => {
    expect(safeNext(path)).toBe(path);
  });
  it.each([null, '', 'users', '//evil.test', '/\\evil.test', 'https://evil.test', 'javascript:alert(1)', '/inconnu', '/users/../x'])(
    'refuse %s',
    (path) => {
      expect(safeNext(path)).toBe('/');
    },
  );
});
