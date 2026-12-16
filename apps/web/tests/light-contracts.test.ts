import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * La landing importe `@fjkm/contracts/translations` pour ne pas embarquer `zod` dans le navigateur : Zod y teste la création
 * de fonctions, ce que la CSP de production signale comme une violation « eval » (l'E2E de la politique de contenu échoue alors).
 * Ce fichier du paquet ne doit donc rien importer ; les schémas de validation sont dans `translations-schemas.ts`.
 */
describe('point d’entrée léger @fjkm/contracts/translations', () => {
  it('n’importe aucun module (ni zod, ni autre fichier du paquet)', () => {
    const source = readFileSync(new URL('../../../packages/contracts/src/translations.ts', import.meta.url), 'utf8');
    expect(source.match(/^\s*import\s/gm)).toBeNull();
    expect(source).not.toMatch(/from\s+['"]/);
  });

  it('expose les constantes que la landing utilise, et aucun schéma de validation', async () => {
    const light = await import('@fjkm/contracts/translations');
    expect(light.UI_LOCALES).toEqual(['mg', 'fr', 'en']);
    expect(Object.keys(light).filter((name) => name.endsWith('Schema'))).toEqual([]);
  });
});
