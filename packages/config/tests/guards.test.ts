import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import stylelint from 'stylelint';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../../..', import.meta.url));
const eslint = new ESLint({ cwd: root });

async function rules(filePath: string, code: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.map((m) => m.ruleId) ?? [];
}

describe('garde-fous ESLint', () => {
  it('interdit un nombre littéral dans la logique de la mesure d’audience (une limite vient de config/)', async () => {
    const code = ['export function run(items: number[]) {', '  for (let index = 0; index < 45; index += 1) items.push(index);', '}'].join('\n');
    for (const path of ['apps/api/src/modules/analytics/x.ts', 'apps/api/src/middleware/cors.ts', 'apps/web/src/consent/x.ts', 'apps/admin/src/features/dashboard/x.ts', 'packages/contracts/src/analytics.ts']) {
      expect(await rules(path, code), path).toContain('@typescript-eslint/no-magic-numbers');
    }
  });
  it('laisse 0, 1 et 2 (indices, pas, paires) et les constantes nommées', async () => {
    const code = ['const LIMIT = 45;', 'export const next = (n: number) => n + 1;', 'export const first = (items: number[]) => items[0] ?? LIMIT;'].join('\n');
    expect(await rules('apps/api/src/modules/analytics/x.ts', code)).toEqual([]);
  });
  it('autorise les nombres dans config/ et dans les tests', async () => {
    const code = 'export const limit = () => 45 * 60;';
    expect(await rules('apps/api/src/config/defaults.ts', code)).toEqual([]);
    expect(await rules('apps/api/tests/unit/x.test.ts', code)).toEqual([]);
  });
  it('interdit process.env hors config/', async () => {
    expect(await rules('apps/api/src/x.ts', 'export const a = process.env.A;')).toContain('no-restricted-properties');
  });
  it('autorise process.env dans config/', async () => {
    expect(await rules('apps/api/src/config/env.ts', 'export const a = process.env;')).toEqual([]);
  });
  it('interdit import.meta.env hors config/', async () => {
    expect(await rules('apps/admin/src/x.ts', 'export const a = import.meta.env.VITE_A;')).toContain(
      'no-restricted-syntax',
    );
  });
  it('interdit une URL littérale', async () => {
    expect(await rules('apps/api/src/x.ts', "export const u = 'http://localhost:4000';")).toContain(
      'no-restricted-syntax',
    );
  });
  it('interdit un nom de cookie littéral', async () => {
    expect(await rules('apps/api/src/x.ts', "export const c = '__Host-fjkm_at';")).toContain('no-restricted-syntax');
  });
  it('interdit un port numérique', async () => {
    expect(await rules('apps/api/src/x.ts', 'export const o = { port: 4000 };')).toContain('no-restricted-syntax');
  });
  it('interdit any', async () => {
    expect(await rules('apps/api/src/x.ts', 'export const a: any = 1;')).toContain('@typescript-eslint/no-explicit-any');
  });
});

describe('garde-fous multilingues', () => {
  it('interdit un texte visible en dur dans un composant', async () => {
    expect(await rules('apps/web/src/x.tsx', 'export const X = () => <p>Bonjour</p>;')).toContain('no-restricted-syntax');
  });
  it('interdit un code de langue en dur', async () => {
    expect(await rules('apps/web/src/x.ts', "export const locale = 'fr';")).toContain('no-restricted-syntax');
  });
  it('tolère les codes dans les données de référence', async () => {
    expect(await rules('apps/api/src/db/seed/data.ts', "export const locale = 'fr';")).toEqual([]);
  });
  it('impose les propriétés CSS logiques', async () => {
    const result = await stylelint.lint({
      code: 'a { margin-left: var(--space-1); text-align: left; }',
      codeFilename: fileURLToPath(new URL('../../../apps/web/src/x.css', import.meta.url)),
      cwd: root,
    });
    expect(result.results[0]?.warnings.map((w) => w.rule).sort()).toEqual([
      'declaration-property-value-disallowed-list',
      'property-disallowed-list',
    ]);
  });
});
