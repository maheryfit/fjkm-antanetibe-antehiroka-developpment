import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';

const eslint = new ESLint({ cwd: fileURLToPath(new URL('../../..', import.meta.url)) });

async function rules(filePath: string, code: string): Promise<(string | null)[]> {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages.map((m) => m.ruleId) ?? [];
}

describe('garde-fous ESLint', () => {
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
