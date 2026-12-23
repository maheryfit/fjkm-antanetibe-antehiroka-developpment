// @vitest-environment jsdom
import { PUBLIC_PATHS } from '@fjkm/contracts';
import { UI_LOCALES } from '@fjkm/i18n';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AUTHOR_URL } from '../../src/config/credit';
import { FallbackNotice } from '../../src/components/FallbackNotice';
import { LanguageSwitcher } from '../../src/components/LanguageSwitcher';
import { SiteFooter } from '../../src/components/SiteFooter';
import { SiteHeader } from '../../src/components/SiteHeader';
import { SkipLink } from '../../src/components/SkipLink';
import ErrorPage from '../../src/app/[locale]/error';
import NotFound from '../../src/app/[locale]/not-found';
import { renderIn } from './render';

const languages = [
  { code: 'mg', nameNative: 'Malagasy' },
  { code: 'fr', nameNative: 'Français' },
  { code: 'en', nameNative: 'English' },
];

describe('sélecteur de langue', () => {
  it('liste les langues publiques, chacune dans sa langue, avec lang et aria-current', () => {
    renderIn('fr', <LanguageSwitcher current="fr" languages={languages} path="/" />);
    const links = within(screen.getByRole('navigation', { name: 'Langue' })).getAllByRole('link');
    expect(links.map((link) => link.getAttribute('lang'))).toEqual(['mg', 'fr', 'en']);
    expect(links.map((link) => link.textContent)).toEqual(['MG Malagasy', 'FR Français', 'EN English']);
    expect(
      links.filter((link) => link.getAttribute('aria-current') === 'true').map((link) => link.getAttribute('lang')),
    ).toEqual(['fr']);
  });
  it('prend chaque nom dans la table des langues, même quand le navigateur ne connaît pas la langue', () => {
    // Chromium n'a pas les noms en malgache : Intl répondrait dans la langue du navigateur.
    vi.spyOn(Intl, 'DisplayNames').mockImplementation(function () {
      return { of: () => 'Malgache' } as unknown as Intl.DisplayNames;
    });
    renderIn('fr', <LanguageSwitcher current="fr" languages={languages} path="/" />);
    expect(screen.getAllByRole('link').map((link) => link.textContent)).toEqual([
      'MG Malagasy',
      'FR Français',
      'EN English',
    ]);
    vi.restoreAllMocks();
  });
  it('se ferme avec Échap et montre la langue courante : drapeau et code', () => {
    const { container } = renderIn('fr', <LanguageSwitcher current="fr" languages={languages} path="/" />);
    const menu = container.querySelector('details') as HTMLDetailsElement;
    const toggle = menu.querySelector('summary') as HTMLElement;
    expect(toggle.textContent).toBe('FR Français');
    expect(toggle.querySelector('img')?.getAttribute('src')).toBe('/flags/fr.svg');
    menu.open = true;
    fireEvent.keyDown(toggle, { key: 'Escape' });
    expect(menu.open).toBe(false);
  });
  it('garde la page courante dans chaque lien', () => {
    renderIn('fr', <LanguageSwitcher current="fr" languages={languages} path="/olona/rakotomanga-i" />);
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/mg/olona/rakotomanga-i',
      '/fr/olona/rakotomanga-i',
      '/en/olona/rakotomanga-i',
    ]);
  });
  it('mène à l’accueil de chaque langue depuis l’accueil', () => {
    renderIn('mg', <LanguageSwitcher current="mg" languages={languages} path="/" />);
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/mg', '/fr', '/en']);
  });
  it('se parcourt au clavier : que des liens, dans l’ordre, sans tabindex', () => {
    renderIn('en', <LanguageSwitcher current="en" languages={languages} path="/" />);
    for (const link of screen.getAllByRole('link')) expect(link.getAttribute('tabindex')).toBeNull();
  });
  it('n’apparaît pas quand il n’y a qu’une langue', () => {
    renderIn('mg', <LanguageSwitcher current="mg" languages={languages.slice(0, 1)} path="/" />);
    expect(screen.queryByRole('navigation')).toBeNull();
  });
  it('refuse un chemin qui ne commence pas par /', () => {
    renderIn('mg', <LanguageSwitcher current="mg" languages={languages} path="//evil.test" />);
    expect(screen.getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual(['/mg', '/fr', '/en']);
  });
});

describe('bandeau de repli', () => {
  it('nomme les deux langues dans la langue de l’interface, avec role=status', () => {
    renderIn('fr', <FallbackNotice requested="fr" shown="mg" />);
    expect(screen.getByRole('status').textContent).toBe(
      'Ce contenu n’est pas encore disponible en français ; il s’affiche en malgache.',
    );
  });
  it('n’apparaît pas sans repli', () => {
    renderIn('fr', <FallbackNotice requested="fr" shown="fr" />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});

describe('entête, pied de page, lien d’évitement', () => {
  it.each(UI_LOCALES)('l’entête (%s) propose les huit rubriques du prototype, la marque et le sélecteur', (locale) => {
    const { container } = renderIn(locale, <SiteHeader languages={languages} />);
    const menu = within(container.querySelector('header') as HTMLElement).getAllByRole('navigation');
    expect(menu.length).toBe(2);
    const hrefs = within(menu[0] as HTMLElement)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(hrefs).toEqual(
      [
        '/#tanana',
        PUBLIC_PATHS.timelines.building,
        PUBLIC_PATHS.timelines['town-church'],
        PUBLIC_PATHS.persons,
        PUBLIC_PATHS.pastors,
        PUBLIC_PATHS.departments,
        PUBLIC_PATHS.jubilees,
        PUBLIC_PATHS.place,
      ].map((path) => `/${locale}${path.startsWith('/#') ? path.slice(1) : path}`),
    );
    expect(screen.getByRole('link', { name: 'FJKM Antanetibe Fitiavana' }).getAttribute('href')).toBe(`/${locale}`);
  });
  it('le lien d’évitement mène au contenu', () => {
    renderIn('en', <SkipLink />);
    const link = screen.getByRole('link', { name: 'Skip to content' });
    expect(link.getAttribute('href')).toBe('#contenu');
  });
  it('le pied de page montre le verset d’envoi dans sa langue, ou rien sans verset', () => {
    renderIn(
      'fr',
      <SiteFooter
        name="FJKM Antanetibe Fitiavana"
        sendoff={{ text: 'Texte du verset', ref: 'Réf 1:1' }}
        sendoffLang="mg"
      />,
    );
    expect(screen.getByText('Texte du verset').closest('blockquote')?.getAttribute('lang')).toBe('mg');
    expect(screen.getByText('Réf 1:1')).toBeTruthy();
    expect(screen.getByRole('contentinfo').textContent).toContain('FJKM Antanetibe Fitiavana');
  });
  it('le pied de page porte les années et les remerciements du jubilé', () => {
    renderIn('fr', <SiteFooter name="FJKM" about="1873–2023 · Antehiroka" thanks="Misaotra" />);
    expect(screen.getByRole('contentinfo').textContent).toContain('1873–2023 · Antehiroka');
    expect(screen.getByText('Misaotra')).toBeTruthy();
  });
  it('le pied de page reste correct sans données du site', () => {
    renderIn('mg', <SiteFooter name="FJKM Antanetibe Fitiavana" />);
    expect(screen.queryByRole('blockquote')).toBeNull();
    expect(screen.getByRole('contentinfo')).toBeTruthy();
  });
});

describe('pages 404 et erreur', () => {
  it.each(UI_LOCALES)('404 utile en %s : titre, accueil et les huit rubriques', (locale) => {
    renderIn(locale, <NotFound />);
    const main = screen.getByRole('main');
    expect(main.getAttribute('id')).toBe('contenu');
    expect(within(main).getByRole('heading', { level: 1 }).textContent).not.toBe('');
    const links = within(main)
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'));
    expect(links).toContain(`/${locale}`);
    expect(links.filter((href) => href !== `/${locale}`)).toHaveLength(8);
  });
  it.each(UI_LOCALES)('erreur utile en %s : réessayer, accueil et rubriques', (locale) => {
    renderIn(locale, <ErrorPage reset={() => undefined} />);
    expect(screen.getByRole('button').textContent).not.toBe('');
    const links = screen.getAllByRole('link').map((link) => link.getAttribute('href'));
    expect(links).toContain(`/${locale}`);
    expect(links).toHaveLength(9);
  });
});

describe('crédit du pied de page', () => {
  it.each(['mg', 'fr', 'en'] as const)('%s : le nom de l’auteur est un lien externe vers son profil, transmettant l’autorité (ni nofollow ni noreferrer)', (locale) => {
    renderIn(locale, <SiteFooter name="FJKM" />);
    const link = screen.getByRole('link', { name: 'Fitahiana Mahery' });
    expect(link.getAttribute('href')).toBe(AUTHOR_URL);
    expect(link.getAttribute('target')).toBe('_blank');
    expect(link.getAttribute('rel')).toBe('noopener');
    expect(link.closest('p')?.textContent).toMatch(/^© [0-9]{4} · Fitahiana Mahery$/);
  });
});
