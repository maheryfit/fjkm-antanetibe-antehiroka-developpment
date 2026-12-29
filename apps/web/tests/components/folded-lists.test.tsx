// @vitest-environment jsdom
import type { PublicEntryDetail, PublicPastor, PublicPersonGroup } from '@fjkm/contracts';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EntryDetail } from '../../src/components/EntryDetail';
import { PastorList } from '../../src/components/PastorList';
import { PersonGroupList } from '../../src/components/PersonGroupList';
import { foldList } from '../../src/lib/fold';
import { renderIn } from './render';

const meta = { requestedLocale: 'mg', locale: 'mg', fallback: false, availableLocales: ['mg'] };
const pastors = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    name: `Pasteur ${count - index}`,
    yearsLabel: `${1900 + index}`,
    startYear: 1900 + index,
    endYear: null,
    isCurrent: index === 0,
    photos: [],
  })) as PublicPastor[];
const persons = (count: number) =>
  Array.from({ length: count }, (_, index) => ({
    slug: `p${index}`,
    name: `Olona ${index}`,
    roleLabel: null,
    yearsLabel: null,
    note: null,
    locale: 'mg',
    fallback: false,
  }));

describe('listes longues repliées', () => {
  it('foldList : replier un seul élément n’a pas de sens, deux ou plus oui', () => {
    expect(foldList([1, 2, 3, 4, 5, 6, 7], 6)).toEqual({ shown: [1, 2, 3, 4, 5, 6, 7], rest: [] });
    expect(foldList([1, 2, 3, 4, 5, 6, 7, 8], 6)).toEqual({ shown: [1, 2, 3, 4, 5, 6], rest: [7, 8] });
    expect(foldList([], 6)).toEqual({ shown: [], rest: [] });
  });

  describe('page des pasteurs', () => {
    it('une seule grille : le pasteur actuel et les plus récents visibles, les plus anciens masqués, comptés, et montrés par un bouton', () => {
      const { container } = renderIn('mg', <PastorList pastors={pastors(9)} meta={meta} />);
      const grid = container.querySelector('ol.pastors');
      expect(grid?.querySelectorAll(':scope > li')).toHaveLength(9);
      expect(grid?.querySelectorAll(':scope > li:not([hidden])')).toHaveLength(6);
      expect(grid?.querySelector('li')?.getAttribute('data-current')).toBe('true');
      expect(grid?.querySelectorAll(':scope > li[hidden][data-older]')).toHaveLength(3);
      expect(container.querySelector('details')).toBeNull();
      const toggle = screen.getByRole('button', { name: 'Mpitandrina teo aloha (3)' });
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      fireEvent.click(toggle);
      expect(grid?.querySelectorAll(':scope > li[hidden]')).toHaveLength(0);
    });
    it('un seul pasteur de plus que la limite : rien n’est masqué', () => {
      const { container } = renderIn('mg', <PastorList pastors={pastors(7)} meta={meta} />);
      expect(container.querySelector('button')).toBeNull();
      expect(container.querySelectorAll('li')).toHaveLength(7);
      expect(container.querySelector('[hidden]')).toBeNull();
    });
    it('même composant et mêmes règles en français : seuls les textes changent', () => {
      const { container } = renderIn('fr', <PastorList pastors={pastors(9)} meta={meta} />);
      const grid = container.querySelector('ol.pastors');
      expect(grid?.querySelectorAll(':scope > li')).toHaveLength(9);
      expect(grid?.querySelectorAll(':scope > li[hidden][data-older]')).toHaveLength(3);
      expect(screen.getByRole('button', { name: 'Pasteurs précédents (3)' })).toBeTruthy();
    });
  });

  describe('olona par groupe', () => {
    const groups = [
      { slug: 'g', title: 'Groupe', locale: 'mg', fallback: false, persons: persons(9) },
    ] as unknown as PublicPersonGroup[];
    it('un groupe trop long montre six personnes, le reste est replié et compté', () => {
      const { container } = renderIn('mg', <PersonGroupList groups={groups} meta={meta} locale="mg" />);
      const [open, folded] = [...container.querySelectorAll('ul.pgrid')];
      expect(open?.querySelectorAll('li')).toHaveLength(6);
      expect(container.querySelector('summary')?.textContent).toBe('Hijery ny hafa (3)');
      expect(folded?.closest('details')?.querySelectorAll('li')).toHaveLength(3);
    });
    it('même composant et mêmes règles en français : seuls les textes changent', () => {
      const { container } = renderIn('fr', <PersonGroupList groups={groups} meta={meta} locale="fr" />);
      expect(container.querySelectorAll('ul.pgrid')[0]?.querySelectorAll('li')).toHaveLength(6);
      expect(container.querySelector('summary')?.textContent).toBe('Voir les 3 autres');
    });
  });

  describe('photos des olona', () => {
    const photo = {
      url: 'http://api.test/p/9.webp',
      variants: [],
      width: 100,
      height: 80,
      alt: 'Visage',
      caption: null,
    };
    const groups = [
      { slug: 'g', title: 'Groupe', locale: 'mg', fallback: false, persons: [{ ...persons(1)[0], photo }] },
    ] as unknown as PublicPersonGroup[];
    it('la liste montre le visage de la personne quand elle a une photo, sinon le repère', () => {
      const { container } = renderIn('mg', <PersonGroupList groups={groups} meta={meta} locale="mg" />);
      expect(container.querySelector('.pcard img')?.getAttribute('src')).toContain('/p/9.webp');
      // Le visage prend la place du repère rond, sans figure ni légende : la légende doublerait le nom et déborderait sur le texte.
      expect(container.querySelector('.pcard img')?.closest('.pcard__ph')).not.toBeNull();
      expect(container.querySelector('.pcard figure, .pcard figcaption')).toBeNull();
    });
    it('le visage est le même en français', () => {
      const { container } = renderIn('fr', <PersonGroupList groups={groups} meta={meta} locale="fr" />);
      expect(container.querySelector('.pcard img')?.closest('.pcard__ph')).not.toBeNull();
    });
  });

  describe('personnes d’une époque', () => {
    const entry = {
      id: '1',
      label: '1873',
      text: 'Texte',
      facts: [],
      persons: persons(9).map(({ slug, name }) => ({ slug, name })),
      photos: [],
      previous: null,
      next: null,
      locale: 'mg',
      fallback: false,
    } as unknown as PublicEntryDetail;
    it('les personnes citées au-delà de six sont repliées', () => {
      const { container } = renderIn(
        'mg',
        <EntryDetail entry={entry} meta={meta} base="/fiainana" section="fiainana" locale="mg" />,
      );
      const [open, folded] = [...container.querySelectorAll('ul.dpeople')];
      expect(open?.querySelectorAll('li')).toHaveLength(6);
      expect(container.querySelector('summary')?.textContent).toBe('Hijery ny hafa (3)');
      expect(folded?.closest('details')?.querySelectorAll('li')).toHaveLength(3);
    });
    it('mêmes règles en français : seuls les textes changent', () => {
      const { container } = renderIn(
        'fr',
        <EntryDetail entry={entry} meta={meta} base="/fiainana" section="fiainana" locale="fr" />,
      );
      expect(container.querySelectorAll('ul.dpeople')[0]?.querySelectorAll('li')).toHaveLength(6);
      expect(container.querySelector('summary')?.textContent).toBe('Voir les 3 autres');
    });
  });
});
