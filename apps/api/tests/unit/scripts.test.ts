import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const pkg = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  scripts: Record<string, string>;
  dependencies: Record<string, string>;
};

describe('commandes de production (SETUP.md §6.2)', () => {
  it.each(['start', 'db:migrate', 'db:seed'])('%s fonctionne sans fichier .env et sans outil de développement', (name) => {
    const [runner = '', ...args] = (pkg.scripts[name] ?? '').split(' ');
    expect(args).toContain('--env-file-if-exists=.env');
    if (runner !== 'node') expect(Object.keys(pkg.dependencies)).toContain(runner);
  });
});
