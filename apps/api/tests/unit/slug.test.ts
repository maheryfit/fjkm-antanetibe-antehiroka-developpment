import { describe, expect, it } from 'vitest';
import { slugify } from '../../src/lib/slug.js';

describe('slugify', () => {
  it.each([
    ['RAKOTOMANGA I', 'rakotomanga-i'],
    ['Fanjakan’Andrianampoinimerina', 'fanjakan-andrianampoinimerina'],
    ['Rakótomanga 1886 – 1964', 'rakotomanga-1886-1964'],
    ['  « Kristiana Tovolahy »  ', 'kristiana-tovolahy'],
  ])('%s => %s', (text, slug) => {
    expect(slugify(text, 120)).toBe(slug);
  });
  it('tronque sans finir par un tiret', () => {
    const slug = slugify('Kristiana Tovolahy 1957', 19);
    expect(slug.length).toBeLessThanOrEqual(20);
    expect(slug.endsWith('-')).toBe(false);
    expect(slug).toBe('kristiana-tovolahy');
  });
  it('ne produit rien de dangereux à partir de symboles seuls', () => {
    expect(slugify('../..//<script>', 40)).toBe('script');
    expect(slugify('***', 40)).toBe('');
  });
});
