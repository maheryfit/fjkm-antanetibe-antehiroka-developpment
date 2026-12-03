import { describe, expect, it } from 'vitest';
import { checkContrast, contrastRatio, resolve, toCss, tokens } from './index.js';

describe('jetons de design', () => {
  it('calcule un contraste WCAG', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
  });
  it('suit les références et les fonds de statut', () => {
    expect(resolve('--color-action')).toBe('#2F6B5E');
    expect(resolve('--color-success-bg')).toBe('#E4EDEA');
  });
  it('ne laisse aucune paire sous son seuil', () => {
    expect(checkContrast()).toEqual([]);
  });
  it('donne aux champs une bordure à 3:1 au moins', () => {
    expect(contrastRatio(resolve('--color-border-control'), resolve('--color-surface'))).toBeGreaterThanOrEqual(3);
  });
  it('émet les variables CSS et le mouvement réduit', () => {
    const css = toCss(tokens);
    expect(css).toContain('--color-action: var(--palette-teal-600)');
    expect(css).toContain('--chart-other: #9A9486');
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*--duration-base: 0ms/);
  });
});
