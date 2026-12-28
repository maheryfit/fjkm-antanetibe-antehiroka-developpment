import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('cartes de pasteurs masquées', () => {
  it('l’attribut hidden l’emporte sur le display: grid de la carte, sinon le bouton « plus anciens » ne change rien à l’écran', () => {
    const css = readFileSync(new URL('../src/app/site.css', import.meta.url), 'utf8');
    expect(css).toMatch(/\.pastor\s*\{[^}]*display:\s*grid/);
    expect(css).toMatch(/\.pastors\s*>\s*\[hidden\]\s*\{\s*display:\s*none;?\s*\}/);
  });
});
