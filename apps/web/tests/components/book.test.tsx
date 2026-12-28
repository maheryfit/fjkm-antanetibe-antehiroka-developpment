// @vitest-environment jsdom
import type { PublicPersonGroup, PublicSite } from '@fjkm/contracts';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookSections } from '../../src/components/BookSections';
import { PersonGroupList } from '../../src/components/PersonGroupList';
import { musicianRows } from '../../src/lib/musicians';
import { renderIn } from './render';

const book: NonNullable<PublicSite['book']> = {
  foreword: {
    paragraphs: ['Avant un'],
    verses: [{ text: 'Verset avant', ref: 'Salamo 1:1' }],
    by: 'RAZAFIARIZAKA Roland',
    role: 'Ny mpitandrina',
  },
  authorNote: {
    paragraphs: ['Note un'],
    elders: ['RATOVELO'],
    closing: ['Fin'],
    by: 'RAZAFINDRAKOTO Jean Robert',
    role: 'Ny Mpanoratra',
  },
  organ: { verse: { text: 'Midera', ref: 'Sal 150' }, paragraphs: ['Orgue acheté'] },
};
const olona: NonNullable<PublicSite['olona']> = [
  { id: 'komity', title: 'Komity', lead: 'Chapeau du comité' },
  { id: 'mpitantsoratra', title: 'Les secrétaires', kind: 'list', items: [['Mpitantsoratra', 'RAKOTOMANGA I']] },
  { id: 'zava-maneno', title: 'Les musiciens', kind: 'list', items: [['1890', 'RAINISOANALY']] },
];

describe('passages du livre sur l’accueil', () => {
  it('montre l’avant-propos, le mot de l’auteur et l’orgue avec ses musiciens, dans la langue du livre', () => {
    renderIn('fr', <BookSections book={book} musicians={olona[2]} sourceLocale="mg" />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Avant-propos',
      'Le mot de l’auteur',
      'La musique à l’église',
    ]);
    for (const text of [
      'Avant un',
      'Verset avant',
      'RAZAFIARIZAKA Roland',
      'Note un',
      'RATOVELO',
      'Orgue acheté',
      'RAINISOANALY',
    ])
      expect(screen.getByText(text, { exact: false })).toBeTruthy();
    expect(screen.getByText('Fin', { exact: true })).toBeTruthy();
    expect(screen.getByText('Avant un').closest('[lang]')?.getAttribute('lang')).toBe('mg');
  });
});

describe('musiciens de l’histoire de l’orgue', () => {
  const rows = (count: number) =>
    Array.from(
      { length: count },
      (_, index) => [String(1900 + index * 5), `Musicien ${index + 1}`] as [string, string],
    );
  const group = (count: number) =>
    ({ id: 'zava-maneno', title: '', kind: 'list', items: rows(count) }) as unknown as NonNullable<
      PublicSite['olona']
    >[number];

  it('regroupe par année les musiciens de l’API, du plus ancien au plus récent', () => {
    expect(
      musicianRows([
        { name: 'A', yearsLabel: null, startYear: 1965, photos: [] },
        { name: 'B', yearsLabel: null, startYear: 1965, photos: [] },
        { name: 'C', yearsLabel: '2000–2005', startYear: 2000, photos: [] },
        { name: 'D', yearsLabel: null, startYear: null, photos: [] },
      ]),
    ).toEqual([
      ['1965', 'A, B'],
      ['2000–2005', 'C'],
      ['', 'D'],
    ]);
  });
  it('les plus récents d’abord visibles, les plus anciens repliés et comptés, tous dans la page', () => {
    const { container } = renderIn('mg', <BookSections book={book} musicians={group(10)} sourceLocale="mg" enhanced />);
    const lists = [...container.querySelectorAll('dl.kv')].filter((list) => list.textContent?.includes('Musicien'));
    expect(lists).toHaveLength(2);
    expect(container.querySelector('summary')?.textContent).toBe('Hijery ny hafa (4)');
    expect(lists[0]?.closest('details')?.querySelectorAll('dt')).toHaveLength(4);
    expect(lists[1]?.closest('details')).toBeNull();
    expect(lists[1]?.querySelectorAll('dt')).toHaveLength(6);
    expect(screen.getByText('Musicien 1')).toBeTruthy(); // le plus ancien reste dans la page
  });
  it('portraits des musiciens qui ont une photo : six visibles, le reste replié, dans la langue source seulement', () => {
    const photo = {
      url: 'http://api.test/p/1.webp',
      variants: [],
      width: 100,
      height: 80,
      alt: 'Portrait',
      caption: null,
    };
    const faces = Array.from({ length: 9 }, (_, index) => ({
      name: `Musicien ${index}`,
      yearsLabel: null,
      startYear: 1990 + index,
      photos: [photo],
    }));
    const { container } = renderIn(
      'mg',
      <BookSections book={book} musicians={group(2)} portraits={faces} sourceLocale="mg" enhanced />,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Sarin’ny mpitendry' })).toBeTruthy();
    const [open, folded] = [...container.querySelectorAll('ul.pastors')];
    expect(open?.querySelectorAll('li')).toHaveLength(6);
    expect(open?.querySelector('img')?.getAttribute('src')).toContain('/p/1.webp');
    expect(container.querySelector('summary')?.textContent).toBe('Hijery ny hafa (3)');
    expect(folded?.closest('details')?.querySelectorAll('li')).toHaveLength(3);
    const other = renderIn('fr', <BookSections book={book} musicians={group(2)} portraits={faces} sourceLocale="mg" />);
    expect(other.container.querySelector('ul.pastors')).toBeNull();
  });
  it('une ligne de plus que la limite, ou une autre langue : tout reste visible', () => {
    const seven = renderIn('mg', <BookSections book={book} musicians={group(7)} sourceLocale="mg" enhanced />);
    expect(seven.container.querySelector('details')).toBeNull();
    seven.unmount();
    const other = renderIn('fr', <BookSections book={book} musicians={group(10)} sourceLocale="mg" />);
    expect(other.container.querySelector('details')).toBeNull();
    expect(other.container.querySelectorAll('dt')).toHaveLength(10);
  });
});

describe('textes du livre sur la page olona', () => {
  const groups: PublicPersonGroup[] = [{ slug: 'komity', title: 'Comité', locale: 'fr', fallback: false, persons: [] }];
  const meta = { requestedLocale: 'fr', locale: 'fr', fallback: false, availableLocales: ['mg', 'fr'] };
  it('ajoute le chapeau de chaque groupe et les listes sans fiches, sauf les musiciens déjà à l’accueil', () => {
    renderIn('fr', <PersonGroupList groups={groups} meta={meta} locale="fr" texts={olona} sourceLocale="mg" />);
    expect(screen.getByText('Chapeau du comité').getAttribute('lang')).toBe('mg');
    const list = screen.getByRole('heading', { name: 'Les secrétaires' }).closest('section') as HTMLElement;
    expect(within(list).getByText('RAKOTOMANGA I')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Les musiciens' })).toBeNull();
  });
});
