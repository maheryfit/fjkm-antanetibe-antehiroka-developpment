// @vitest-environment jsdom
import type { PublicPersonGroup, PublicSite } from '@fjkm/contracts';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BookSections } from '../../src/components/BookSections';
import { PersonGroupList } from '../../src/components/PersonGroupList';
import { renderIn } from './render';

const book: NonNullable<PublicSite['book']> = {
  foreword: { paragraphs: ['Avant un'], verses: [{ text: 'Verset avant', ref: 'Salamo 1:1' }], by: 'RAZAFIARIZAKA Roland', role: 'Ny mpitandrina' },
  authorNote: { paragraphs: ['Note un'], elders: ['RATOVELO'], closing: ['Fin'], by: 'RAZAFINDRAKOTO Jean Robert', role: 'Ny Mpanoratra' },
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
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Avant-propos', 'Le mot de l’auteur', 'La musique à l’église']);
    for (const text of ['Avant un', 'Verset avant', 'RAZAFIARIZAKA Roland', 'Note un', 'RATOVELO', 'Orgue acheté', 'RAINISOANALY']) expect(screen.getByText(text, { exact: false })).toBeTruthy();
    expect(screen.getByText('Fin', { exact: true })).toBeTruthy();
    expect(screen.getByText('Avant un').closest('[lang]')?.getAttribute('lang')).toBe('mg');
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
