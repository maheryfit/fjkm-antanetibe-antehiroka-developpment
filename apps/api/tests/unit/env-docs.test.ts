import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');

function documented(): string[] {
  const section = read('../../../../SETUP.md').split('### 4.1')[1]?.split('### 4.2')[0] ?? '';
  return section
    .split(/\r?\n/)
    .filter((line) => line.startsWith('|'))
    .flatMap((line) => [...(line.split('|')[1] ?? '').matchAll(/`([A-Z][A-Z0-9_]+)`/g)].map((m) => m[1] ?? ''));
}

const exampleKeys = () =>
  read('../../.env.example')
    .split(/\r?\n/)
    .map((line) => /^([A-Z][A-Z0-9_]*)=/.exec(line)?.[1])
    .filter((key): key is string => key !== undefined);

describe('documentation des variables', () => {
  it('SETUP.md §4.1 et .env.example listent les mêmes variables', () => {
    expect(exampleKeys().sort()).toEqual(documented().sort());
  });
});
