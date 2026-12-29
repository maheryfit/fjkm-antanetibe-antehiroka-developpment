// @vitest-environment jsdom
import type { PublicDepartment, PublicDepartmentDetail, PublicJubilee, PublicPlace, PublicSite } from '@fjkm/contracts';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DepartmentDetail } from '../../src/components/DepartmentDetail';
import { DepartmentList } from '../../src/components/DepartmentList';
import { HomeSections } from '../../src/components/HomeSections';
import { JubileeList } from '../../src/components/JubileeList';
import { PlaceCard } from '../../src/components/PlaceCard';
import { renderIn } from './render';

const meta = (extra: Record<string, unknown> = {}) => ({
  requestedLocale: 'fr',
  locale: 'fr',
  fallback: false,
  availableLocales: ['mg', 'fr'],
  ...extra,
});
const photo = (n: number) => ({
  url: `http://api.test/p/${n}.webp`,
  variants: [],
  width: 100,
  height: 80,
  alt: `Photo ${n}`,
  caption: null,
});

const department: PublicDepartment = {
  slug: 'sa',
  code: 'SA',
  name: 'Sekoly Alahady',
  title: 'Sekoly Alahady',
  foundedYear: 1877,
  foundedText: '1877',
  info: 'Info',
  locale: 'fr',
  fallback: false,
};

describe('sampana', () => {
  it('liste les sampana avec année, lien et langue de chaque fiche', () => {
    renderIn(
      'fr',
      <DepartmentList
        departments={[
          department,
          { ...department, slug: 'fmk', code: 'FMK', title: 'FMK', locale: 'mg', fallback: true },
        ]}
        meta={meta()}
        locale="fr"
      />,
    );
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href'))).toEqual([
      '/fr/sampana/sa',
      '/fr/sampana/fmk',
    ]);
    const cards = screen.getAllByRole('listitem');
    expect(cards[1]?.getAttribute('lang')).toBe('mg');
    expect(within(cards[1] as HTMLElement).getByText('malgache')).toBeTruthy();
  });
  const detail: PublicDepartmentDetail = {
    ...department,
    blocks: [
      {
        h: 'Ireo namorona',
        p: 'Premier\nSecond',
        kv: [['Ny Filoha', 'RAHARIMALALA']],
        ul: ['Un', 'Deux'],
        after: 'Après la liste',
      },
    ],
    verses: [{ text: 'Texte du verset', ref: 'Lioka 15:15' }],
    photos: [photo(1)],
  };
  it('rend les blocs h / p / kv / ul / after dans l’ordre', () => {
    const { container } = renderIn(
      'fr',
      <DepartmentDetail department={detail} meta={meta()} locale="fr" verseLang="mg" />,
    );
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Sekoly Alahady');
    expect(screen.getByRole('heading', { name: 'Ireo namorona' })).toBeTruthy();
    expect(screen.getByText('Premier')).toBeTruthy();
    expect(screen.getByText('Second')).toBeTruthy();
    expect(screen.getByText('Ny Filoha').tagName).toBe('DT');
    expect(screen.getByText('RAHARIMALALA').tagName).toBe('DD');
    expect(screen.getAllByRole('listitem').map((li) => li.textContent)).toEqual(['Un', 'Deux']);
    expect(screen.getByText('Après la liste')).toBeTruthy();
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });
  it('garde les versets dans la langue source, jamais présentés comme traduits', () => {
    renderIn('fr', <DepartmentDetail department={detail} meta={meta()} locale="fr" verseLang="mg" />);
    expect(screen.getByText('Texte du verset').closest('blockquote')?.getAttribute('lang')).toBe('mg');
    expect(screen.getByRole('link', { name: /Retour à : Départements/ }).getAttribute('href')).toBe('/fr/sampana');
  });
});

describe('jobily', () => {
  const jubilee = (n: number, photos: number): PublicJubilee => ({
    n,
    title: `Jubilé ${n}`,
    whenLabel: '1973',
    leadText: 'Chapeau',
    facts: ['Fait un'],
    photos: Array.from({ length: photos }, (_, i) => photo(n * 100 + i)),
    locale: 'mg',
    fallback: false,
  });
  const extras = {
    '150': {
      committee: ['Atoa RAJERISON Liva'],
      message: 'Message du jubilé',
      verse: { text: 'Verset', ref: 'II Tantara 7:16' },
      galleries: [
        { h: '', photos: 1 },
        { h: 'Ny komity', photos: 2 },
      ],
    },
  };
  it('liste les jubilés dans l’ordre reçu avec chapeau, faits et compléments du livre', () => {
    renderIn(
      'mg',
      <JubileeList
        jubilees={[jubilee(100, 0), jubilee(150, 3)]}
        extras={extras}
        meta={meta({ requestedLocale: 'mg', locale: 'mg' })}
        locale="mg"
        sourceLocale="mg"
      />,
    );
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Jubilé 100',
      'Jubilé 150',
    ]);
    expect(screen.getByText('Atoa RAJERISON Liva')).toBeTruthy();
    expect(screen.getByText('Message du jubilé')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Ny komity' })).toBeTruthy();
    expect(screen.getAllByRole('img')).toHaveLength(3);
  });
  it('affiche toutes les photos sans titres quand la galerie ne correspond plus', () => {
    renderIn(
      'mg',
      <JubileeList jubilees={[jubilee(150, 5)]} extras={extras} meta={meta()} locale="mg" sourceLocale="mg" />,
    );
    expect(screen.queryByRole('heading', { name: 'Ny komity' })).toBeNull();
    expect(screen.getAllByRole('img')).toHaveLength(5);
  });
  it('reste lisible sans compléments', () => {
    renderIn(
      'fr',
      <JubileeList
        jubilees={[jubilee(150, 0)]}
        meta={meta({ locale: 'mg', fallback: true })}
        locale="fr"
        sourceLocale="mg"
      />,
    );
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('Chapeau')).toBeTruthy();
  });
});

describe('toerana', () => {
  const place: PublicPlace = {
    name: 'FJKM Antanetibe Fitiavana',
    type: 'church',
    address: 'Antanetibe, Antehiroka',
    lat: -18.834934,
    lng: 47.467408,
    hours: 'Alahady 08:00',
    notes: 'Notes',
    isMain: true,
    coordinatesConfirmed: true,
    locale: 'mg',
    fallback: false,
  };
  const view = (extra: Partial<PublicPlace> = {}) =>
    renderIn('fr', <PlaceCard place={{ ...place, ...extra }} locale="fr" />);
  it('montre adresse, horaires et un lien d’itinéraire sûr', () => {
    view();
    expect(screen.getByText('Antanetibe, Antehiroka')).toBeTruthy();
    expect(screen.getByText('Alahady 08:00')).toBeTruthy();
    const link = screen.getByRole('link', { name: 'Itinéraire' });
    expect(link.getAttribute('href')).toBe('https://www.google.com/maps/dir/?api=1&destination=-18.834934,47.467408');
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    expect(link.getAttribute('target')).toBe('_blank');
  });
  it('carte OpenStreetMap intégrée dans toutes les langues (ici en français), chargée à l’approche de l’écran', () => {
    const { container } = view();
    const frame = container.querySelector('iframe');
    expect(frame?.getAttribute('src')).toContain('https://www.openstreetmap.org/export/embed.html?bbox=');
    expect(frame?.getAttribute('title')).toBe('Carte OpenStreetMap : emplacement de FJKM Antanetibe Fitiavana');
    expect(frame?.getAttribute('loading')).toBe('lazy');
    expect(screen.queryByRole('button', { name: 'Afficher la carte' })).toBeNull();
  });
  it('en malgache : la même carte, titres et notes dans la langue, sans schéma ni bouton « afficher la carte »', () => {
    const { container } = renderIn('mg', <PlaceCard place={{ ...place, locale: 'mg' }} locale="mg" />);
    const frame = container.querySelector('iframe');
    expect(frame?.getAttribute('src')).toBe(
      'https://www.openstreetmap.org/export/embed.html?bbox=47.462408,-18.839934,47.472408,-18.829934&layer=mapnik&marker=-18.834934,47.467408',
    );
    expect(frame?.getAttribute('loading')).toBe('lazy');
    expect(frame?.getAttribute('title')).toBe('Sarintany OpenStreetMap : toeran’ny FJKM Antanetibe Fitiavana');
    expect(container.querySelector('svg.locator')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Aseho ny sarintany' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Làlana mankany' })).toBeTruthy();
  });
  it('mentionne une position non confirmée', () => {
    view({ coordinatesConfirmed: false });
    expect(screen.getByText('La position exacte n’est pas encore confirmée.')).toBeTruthy();
  });
  it('ne mentionne rien quand elle est confirmée', () => {
    view();
    expect(screen.queryByText('La position exacte n’est pas encore confirmée.')).toBeNull();
  });
});

describe('accueil', () => {
  const site: PublicSite = {
    profile: {
      name: 'FJKM Antanetibe Fitiavana',
      place: 'Antehiroka',
      jubilee: 'Jobily faha 150 taona',
      years: '1873–2023',
      verse: { text: 'Verset d’ouverture', ref: 'II Tantara 7:16' },
      sendoff: { text: 'x', ref: 'y' },
    },
    narrative: {
      stages: [{ year: '1873', label: 'Trano zozoro' }],
      village: {
        intro: 'Intro village',
        move: 'Move',
        settle: 'Settle',
        faith: 'Faith',
        facts: [{ big: '3', small: 'fianakaviana' }],
      },
      chantier: { intro: 'Intro chantier', figures: [{ big: '5', title: 'Taona', text: 'Texte' }], bell: 'Lakolosy' },
      daughters: {
        lead: 'Chapeau filles',
        near: ['Ambohidroa'],
        built: [{ name: 'Eglise A', by: 'Par B' }],
        together: ['C'],
        regions: ['D'],
      },
      jubilee: { message: { text: 'Message', by: 'RAJERISON Liva', role: 'Filoha' }, thanks: 'Merci' },
    },
  };
  const timeline = (key: 'building' | 'town-church', id: string) => ({
    key,
    title: 'Frise',
    categoryLabel: 'Sokajy',
    categories: [],
    locale: 'mg',
    fallback: false,
    entries: [
      {
        id,
        label: '1875',
        sortYear: 1875,
        categorySlug: null,
        text: `Texte ${key}`,
        facts: [],
        persons: [],
        locale: 'mg',
        fallback: false,
      },
    ],
  });
  const view = (m = meta({ locale: 'mg', fallback: true })) =>
    renderIn(
      'fr',
      <HomeSections
        site={site}
        meta={m}
        locale="fr"
        building={timeline('building', '7')}
        life={timeline('town-church', '9')}
      />,
    );

  it('montre toutes les sections, lisibles sans animation', () => {
    view();
    // Le nom d'abord, puis le complément qui dit ce qu'est le site et où (mot-clé « Antehiroka »).
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'FJKM Antanetibe Fitiavana — Église protestante FJKM à Antehiroka, Antananarivo',
    );
    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)).toEqual([
      'Antanetibe et ses habitants',
      'L’histoire du temple',
      'La vie de la ville et de l’église',
      'La construction du temple',
      'Églises fondées aux alentours',
      'Jubilé d’or',
    ]);
    for (const text of [
      'Intro village',
      'Trano zozoro',
      'Intro chantier',
      'Chapeau filles',
      'Eglise A',
      'Ambohidroa',
      'Verset d’ouverture',
    ])
      expect(screen.getByText(text, { exact: false })).toBeTruthy();
  });
  it('mène aux deux frises', () => {
    view();
    const links = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    expect(links).toEqual(expect.arrayContaining(['/fr/fiangonana/7', '/fr/fiainana/9']));
  });
  it('signale le repli et déclare la langue des textes narratifs', () => {
    view();
    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('Intro village').closest('[lang]')?.getAttribute('lang')).toBe('mg');
  });
  it('sans repli, ne déclare pas de langue différente', () => {
    view(meta());
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Intro village').closest('[lang]')).toBeNull();
  });

  describe('accès pratiques et lecture allégée (langue source seulement)', () => {
    const place = {
      name: 'FJKM Antanetibe Fitiavana',
      type: 'church',
      address: 'Antanetibe, Antehiroka',
      lat: -18.834934,
      lng: 47.467408,
      hours: 'Alahady 08:00',
      notes: null,
      isMain: true,
      coordinatesConfirmed: true,
      locale: 'mg',
      fallback: false,
    } as unknown as PublicPlace;
    const sourceMeta = meta({ requestedLocale: 'mg', locale: 'mg' });
    const source = (props: Record<string, unknown> = {}) =>
      renderIn(
        'mg',
        <HomeSections
          site={site}
          meta={sourceMeta}
          locale="mg"
          building={timeline('building', '7')}
          life={timeline('town-church', '9')}
          {...props}
        />,
      );

    it('héros : des boutons explicites vers la visite, l’itinéraire et l’histoire', () => {
      source({ place });
      expect(screen.getByRole('link', { name: 'Tonga mivavaka' }).getAttribute('href')).toBe('#visite');
      expect(screen.getByRole('link', { name: 'Hijery ny tantara' }).getAttribute('href')).toBe('#tanana');
      const directions = screen.getAllByRole('link', { name: 'Hahita ny làlana' });
      expect(directions).toHaveLength(2); // héros et bloc de visite
      for (const link of directions) {
        expect(link.getAttribute('href')).toBe(
          'https://www.google.com/maps/dir/?api=1&destination=-18.834934,47.467408',
        );
        expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      }
      expect(screen.queryByRole('link', { name: 'Hijery ny sampana' })).toBeNull(); // pas de département publié
    });

    it('bloc « Mitsidika anay » : adresse et horaires avant l’histoire', () => {
      const { container } = source({ place });
      expect(screen.getByRole('heading', { level: 2, name: 'Mitsidika anay' })).toBeTruthy();
      const visit = container.querySelector('#visite');
      expect(visit?.textContent).toContain('Antanetibe, Antehiroka');
      expect(visit?.textContent).toContain('Alahady 08:00');
      expect(visit?.compareDocumentPosition(container.querySelector('#tanana') as Element) ?? 0).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });

    it('sans lieu publié : ni bloc de visite, ni boutons de visite ou d’itinéraire, et l’histoire devient le bouton principal', () => {
      const { container } = source();
      expect(container.querySelector('#visite')).toBeNull();
      expect(screen.queryByRole('link', { name: 'Tonga mivavaka' })).toBeNull();
      expect(screen.queryByRole('link', { name: 'Hahita ny làlana' })).toBeNull();
      expect(screen.getByRole('link', { name: 'Hijery ny tantara' }).className).toBe('btn');
    });

    it('carte OpenStreetMap intégrée à la place du schéma, chargée à l’approche de l’écran', () => {
      const { container } = source({ place });
      const frame = container.querySelector('#carte iframe');
      expect(frame?.getAttribute('src')).toBe(
        'https://www.openstreetmap.org/export/embed.html?bbox=47.462408,-18.839934,47.472408,-18.829934&layer=mapnik&marker=-18.834934,47.467408',
      );
      expect(frame?.getAttribute('title')).toBe('Sarintany OpenStreetMap : toeran’ny FJKM Antanetibe Fitiavana');
      expect(frame?.getAttribute('loading')).toBe('lazy');
      expect(frame?.getAttribute('sandbox')).not.toContain('allow-top-navigation');
      expect(container.querySelector('#carte svg.locator')).toBeNull();
    });

    it('en français aussi : la carte intégrée, sans schéma des environs', () => {
      const { container } = renderIn(
        'fr',
        <HomeSections
          site={site}
          meta={meta()}
          locale="fr"
          place={place}
          building={timeline('building', '7')}
          life={timeline('town-church', '9')}
        />,
      );
      expect(container.querySelector('#carte iframe')).not.toBeNull();
      expect(container.querySelector('#carte svg.locator')).toBeNull();
    });

    it('pasteurs : une seule grille, les plus anciens masqués puis montrés par un bouton, et un lien vers tous qui ne chevauche pas la liste', () => {
      const pastors = Array.from({ length: 9 }, (_, index) => ({
        name: `Pasteur ${index + 1}`,
        yearsLabel: null,
        startYear: 1900 + index,
        endYear: null,
        isCurrent: index === 8,
        photos: [],
      }));
      const { container } = source({ pastors });
      const grid = container.querySelector('ol#pastors');
      expect(grid?.querySelectorAll(':scope > li')).toHaveLength(9); // tous dans la même grille : rangées alignées
      expect(grid?.querySelectorAll(':scope > li[hidden][data-older]')).toHaveLength(5);
      expect(container.querySelector('details')?.closest('#mpitandrina')).toBeNull(); // plus de second bloc replié
      const toggle = screen.getByRole('button', { name: 'Mpitandrina teo aloha (5)' });
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(toggle.getAttribute('aria-controls')).toBe('pastors');
      fireEvent.click(toggle);
      expect(toggle.getAttribute('aria-expanded')).toBe('true');
      expect(grid?.querySelectorAll(':scope > li[hidden]')).toHaveLength(0);
      fireEvent.click(toggle);
      expect(grid?.querySelectorAll(':scope > li[hidden]')).toHaveLength(5);
      const all = screen.getByRole('link', { name: 'Hijery ny mpitandrina rehetra' });
      expect(all.getAttribute('href')).toBe('/mg/mpitandrina');
      // Pas de marge négative : le lien (classe « hist__more ») remonterait sous les cartes.
      expect(all.closest('p')?.className).toBe('pastors__all');
    });

    it('les longs textes sont repliés mais restent dans la page ; le premier paragraphe reste visible', () => {
      source();
      expect(screen.getByText('Move').closest('details')).not.toBeNull();
      expect(screen.getByText('Texte', { exact: false, selector: '.fig p' }).closest('details')).not.toBeNull();
      expect(screen.getByText('Ambohidroa').closest('details')).not.toBeNull();
      expect(screen.getByText('Intro village').closest('details')).toBeNull();
      expect(screen.getAllByText('Hamaky ny tohiny')).toHaveLength(3);
    });

    it('« Ao amin’ity pejy ity » : chaque lien mène à une section qui existe', () => {
      const { container } = source({ place });
      const nav = screen.getByRole('navigation', { name: 'Ao amin’ity pejy ity' });
      const targets = within(nav)
        .getAllByRole('link')
        .map((link) => link.getAttribute('href') as string);
      expect(targets).toEqual(
        expect.arrayContaining([
          '#tanana',
          '#frise',
          '#tantara',
          '#chantier',
          '#fiangonana-manodidina',
          '#carte',
          '#jobily',
        ]),
      );
      for (const target of targets) expect(container.querySelector(target), target).not.toBeNull();
    });

    it('en français : mêmes blocs et mêmes boutons, seuls les textes changent', () => {
      const { container } = view();
      expect(container.querySelector('.toc, .fold, .hero__cta')).not.toBeNull();
      expect(screen.getByRole('link', { name: 'Découvrir notre histoire' }).getAttribute('href')).toBe('#tanana');
      expect(screen.getByRole('navigation', { name: 'Sur cette page' })).toBeTruthy();
    });
  });
});
