// @vitest-environment jsdom
import type { PublicEntry, PublicEntryDetail, PublicPhoto, PublicTimelineWithEntries } from '@fjkm/contracts';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EntryDetail } from '../../src/components/EntryDetail';
import { TimelineList } from '../../src/components/TimelineList';
import { renderIn } from './render';

const entry = (id: string, label: string, extra: Partial<PublicEntry> = {}): PublicEntry => ({
  id,
  label,
  sortYear: Number(label) || null,
  categorySlug: 'tanana',
  text: `Texte ${label}\nSecond paragraphe ${label}`,
  facts: [],
  persons: [],
  locale: 'fr',
  fallback: false,
  ...extra,
});
const timeline = (entries: PublicEntry[]): PublicTimelineWithEntries => ({
  key: 'town-church',
  title: 'La vie de la ville et de l’église',
  categoryLabel: 'Catégorie',
  categories: [{ slug: 'tanana', label: 'Ville' }],
  locale: 'fr',
  fallback: false,
  entries,
});
const meta = (extra: Record<string, unknown> = {}) => ({ requestedLocale: 'fr', locale: 'fr', fallback: false, availableLocales: ['mg', 'fr'], ...extra });
const photo = (extra: Partial<PublicPhoto> = {}): PublicPhoto => ({
  url: 'http://api.test/p/1.webp',
  variants: [{ width: 480, url: 'http://api.test/p/1-480.webp' }],
  width: 1000,
  height: 500,
  alt: 'Texte alternatif',
  caption: 'Légende',
  ...extra,
});

describe('frise', () => {
  it('liste les entrées dans l’ordre reçu, avec année, catégorie et lien vers le détail', () => {
    renderIn('fr', <TimelineList timeline={timeline([entry('A1', '1873'), entry('B2', '1920')])} meta={meta()} base="/fiainana" locale="fr" />);
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
    expect(headings).toEqual(['1873', '1920']);
    expect(screen.getAllByText('Catégorie : Ville')).toHaveLength(2);
    expect(screen.getAllByRole('link', { name: /Voir le détail/ }).map((a) => a.getAttribute('href'))).toEqual(['/fr/fiainana/A1', '/fr/fiainana/B2']);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('La vie de la ville et de l’église');
  });
  it('ne montre jamais de photo dans la frise', () => {
    const { container } = renderIn('fr', <TimelineList timeline={timeline([entry('A1', '1873')])} meta={meta()} base="/fiainana" locale="fr" />);
    expect(container.querySelector('img, picture, figure')).toBeNull();
  });
  it('signale le repli de la page et marque la langue d’une entrée qui diffère', () => {
    const entries = [entry('A1', '1873', { locale: 'mg', fallback: true }), entry('B2', '1920')];
    renderIn('fr', <TimelineList timeline={timeline(entries)} meta={meta({ locale: 'mg', fallback: true })} base="/fiainana" locale="fr" />);
    expect(screen.getByRole('status')).toBeTruthy();
    const items = screen.getAllByRole('listitem').filter((li) => li.querySelector('h2'));
    expect(items.map((li) => li.getAttribute('lang'))).toEqual(['mg', null]);
  });
  it('n’affiche pas de bandeau sans repli', () => {
    renderIn('fr', <TimelineList timeline={timeline([entry('A1', '1873')])} meta={meta()} base="/fiainana" locale="fr" />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('détail d’une entrée', () => {
  const detail = (extra: Partial<PublicEntryDetail> = {}): PublicEntryDetail => ({
    ...entry('B2', '1920', { facts: ['15 m × 7 m'], persons: [{ slug: 'rakotomanga-i', name: 'RAKOTOMANGA I' }] }),
    photos: [photo(), photo({ alt: null, caption: null, variants: [] })],
    previous: { id: 'A1', label: '1873' },
    next: { id: 'C3', label: '1957' },
    ...extra,
  });
  const view = (data: PublicEntryDetail, m = meta()) => renderIn('fr', <EntryDetail entry={data} meta={m} base="/fiainana" section="fiainana" locale="fr" />);

  it('montre le texte entier en paragraphes, les faits et le titre', () => {
    view(detail());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('1920');
    expect(screen.getByText('Texte 1920')).toBeTruthy();
    expect(screen.getByText('Second paragraphe 1920')).toBeTruthy();
    expect(screen.getByText('15 m × 7 m')).toBeTruthy();
  });
  it('lie les personnes à leur page', () => {
    view(detail());
    expect(screen.getByRole('link', { name: 'RAKOTOMANGA I' }).getAttribute('href')).toBe('/fr/olona/rakotomanga-i');
  });
  it('montre les photos avec alt et légende de l’API, et des tailles adaptées', () => {
    const { container } = view(detail());
    const images = [...container.querySelectorAll('img')];
    expect(images[0]?.getAttribute('alt')).toBe('Texte alternatif');
    expect(images[0]?.getAttribute('srcset')).toBe('http://api.test/p/1-480.webp 480w, http://api.test/p/1.webp 1000w');
    expect([images[0]?.getAttribute('width'), images[0]?.getAttribute('height'), images[0]?.getAttribute('loading')]).toEqual(['1000', '500', 'lazy']);
    expect(screen.getByText('Légende').closest('figure')).toBeTruthy();
    expect(images[1]?.getAttribute('alt')).toBe('');
  });
  it('propose précédent et suivant, et le retour à la frise', () => {
    view(detail());
    const pager = screen.getByRole('navigation', { name: 'Autres étapes de cette frise' });
    expect(within(pager).getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/fr/fiainana/A1', '/fr/fiainana/C3']);
    expect(screen.getByRole('link', { name: /Retour à : Ville et église/ }).getAttribute('href')).toBe('/fr/fiainana');
  });
  it('omet ce qui manque : pas de pager aux deux bouts, pas de photos, pas de personnes', () => {
    view(detail({ previous: null, next: null, photos: [], persons: [], facts: [] }));
    expect(screen.queryByRole('navigation', { name: 'Autres étapes de cette frise' })).toBeNull();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.queryByText('Personnes citées à cette date')).toBeNull();
  });
  it('en repli : bandeau et langue du texte', () => {
    const { container } = view(detail({ locale: 'mg', fallback: true }), meta({ locale: 'mg', fallback: true }));
    expect(screen.getByRole('status')).toBeTruthy();
    expect(container.querySelector('article')?.getAttribute('lang')).toBe('mg');
  });
});
