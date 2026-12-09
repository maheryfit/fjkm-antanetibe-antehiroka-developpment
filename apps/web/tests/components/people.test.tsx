// @vitest-environment jsdom
import type { PublicPastor, PublicPerson, PublicPersonDetail, PublicPersonGroup } from '@fjkm/contracts';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PastorList } from '../../src/components/PastorList';
import { PersonDetail } from '../../src/components/PersonDetail';
import { PersonGroupList } from '../../src/components/PersonGroupList';
import { renderIn } from './render';

const person = (slug: string, extra: Partial<PublicPerson> = {}): PublicPerson => ({ slug, name: slug.toUpperCase(), roleLabel: 'Rôle', yearsLabel: '1886–1964', note: null, locale: 'fr', fallback: false, ...extra });
const group = (slug: string, persons: PublicPerson[], extra: Partial<PublicPersonGroup> = {}): PublicPersonGroup => ({ slug, title: `Groupe ${slug}`, locale: 'fr', fallback: false, persons, ...extra });
const meta = (extra: Record<string, unknown> = {}) => ({ requestedLocale: 'fr', locale: 'fr', fallback: false, availableLocales: ['mg', 'fr'], ...extra });

describe('olona groupés', () => {
  it('garde l’ordre des groupes et des personnes reçu de l’API, avec lien vers la fiche', () => {
    renderIn('fr', <PersonGroupList groups={[group('b', [person('zed'), person('abe')]), group('a', [person('mia')])]} meta={meta()} locale="fr" />);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Personnes');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Groupe b', 'Groupe a']);
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual(['/fr/olona/zed', '/fr/olona/abe', '/fr/olona/mia']);
  });
  it('mêle fiches traduites et fiches en repli : chaque carte porte sa langue, visible et déclarée', () => {
    const groups = [group('a', [person('zed'), person('abe', { locale: 'mg', fallback: true })])];
    renderIn('fr', <PersonGroupList groups={groups} meta={meta()} locale="fr" />);
    const cards = screen.getAllByRole('listitem').filter((li) => li.querySelector('h3'));
    expect(cards.map((li) => li.getAttribute('lang'))).toEqual([null, 'mg']);
    expect(within(cards[1] as HTMLElement).getByText('malgache')).toBeTruthy();
    expect(within(cards[0] as HTMLElement).queryByText('malgache')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('affiche le bandeau quand toute la page est en repli', () => {
    renderIn('fr', <PersonGroupList groups={[group('a', [person('abe', { locale: 'mg', fallback: true })], { locale: 'mg', fallback: true })]} meta={meta({ locale: 'mg', fallback: true })} locale="fr" />);
    expect(screen.getByRole('status')).toBeTruthy();
  });
});

describe('fiche d’une personne', () => {
  const detail = (extra: Partial<PublicPersonDetail> = {}): PublicPersonDetail => ({
    ...person('rakotomanga-i', { note: 'Une note' }),
    groupSlug: 'mpitantara',
    photos: [{ url: 'http://api.test/p/1.webp', variants: [], width: 400, height: 300, alt: 'Portrait', caption: 'Légende' }],
    entries: [
      { timeline: 'town-church', id: 'A1', label: '1886' },
      { timeline: 'building', id: 'B2', label: '1920' },
    ],
    ...extra,
  });
  const view = (data: PublicPersonDetail, m = meta()) => renderIn('fr', <PersonDetail person={data} meta={m} locale="fr" />);

  it('montre nom, rôle, années, note et photos', () => {
    const { container } = view(detail());
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('RAKOTOMANGA-I');
    expect(screen.getByText('Une note')).toBeTruthy();
    expect(container.querySelector('img')?.getAttribute('alt')).toBe('Portrait');
  });
  it('lie chaque date à son entrée de frise, dans la bonne rubrique', () => {
    view(detail());
    expect(screen.getByRole('link', { name: '1886' }).getAttribute('href')).toBe('/fr/fiainana/A1');
    expect(screen.getByRole('link', { name: '1920' }).getAttribute('href')).toBe('/fr/fiangonana/B2');
  });
  it('omet photos et dates quand il n’y en a pas', () => {
    const { container } = view(detail({ photos: [], entries: [], note: null }));
    expect(container.querySelector('img')).toBeNull();
    expect(screen.queryByText('Dates dans la frise')).toBeNull();
  });
  it('en repli : bandeau et langue de la fiche', () => {
    const { container } = view(detail({ locale: 'mg', fallback: true }), meta({ locale: 'mg', fallback: true }));
    expect(screen.getByRole('status')).toBeTruthy();
    expect(container.querySelector('article')?.getAttribute('lang')).toBe('mg');
  });
  it('permet de revenir à la liste', () => {
    view(detail());
    expect(screen.getByRole('link', { name: /Retour à : Personnes/ }).getAttribute('href')).toBe('/fr/olona');
  });
});

describe('mpitandrina', () => {
  const pastor = (name: string, extra: Partial<PublicPastor> = {}): PublicPastor => ({ name, yearsLabel: '1900–1920', startYear: 1900, endYear: 1920, isCurrent: false, photos: [], ...extra });
  it('met en avant un seul pasteur actuel, par du texte et non par la seule couleur', () => {
    renderIn('fr', <PastorList pastors={[pastor('Actuel', { isCurrent: true, endYear: null, yearsLabel: '2010–' }), pastor('Ancien')]} meta={meta()} />);
    expect(screen.getAllByText('Actuel', { selector: 'span' })).toHaveLength(1);
    const items = screen.getAllByRole('listitem');
    expect(items.map((li) => li.getAttribute('data-current'))).toEqual(['true', null]);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Pasteurs');
  });
  it('garde l’ordre de l’API et montre les années', () => {
    renderIn('fr', <PastorList pastors={[pastor('Un'), pastor('Deux')]} meta={meta()} />);
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual(['Un', 'Deux']);
    expect(screen.getAllByText('1900–1920')).toHaveLength(2);
  });
  it('montre les photos', () => {
    const { container } = renderIn('fr', <PastorList pastors={[pastor('Un', { photos: [{ url: 'http://api.test/x.webp', variants: [], width: 10, height: 10, alt: 'Portrait', caption: null }] })]} meta={meta()} />);
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });
});
