// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { loadMessages } from '@fjkm/i18n';
import { NextIntlClientProvider } from 'next-intl';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Analytics } from '../src/consent/Analytics';
import { ConsentBanner } from '../src/consent/ConsentBanner';
import { ConsentProvider } from '../src/consent/ConsentProvider';
import { ManageConsent } from '../src/consent/ManageConsent';
import { clearMeasurementCookies, parseChoice } from '../src/consent/storage';
import { track } from '../src/lib/track';

const path = { current: '/mg' };
vi.mock('next/navigation', () => ({ usePathname: () => path.current }));

const ID = 'G-ABC123XYZ9';
const COOKIE = { name: 'fjkm_consent', days: 180 };
type Gtag = { dataLayer?: unknown[]; gtag?: unknown };
const win = window as unknown as Gtag;
const gtagScripts = () => [...document.querySelectorAll<HTMLScriptElement>('script[src*="googletagmanager"]')];
const events = () => (win.dataLayer ?? []).map((entry) => Array.from(entry as ArrayLike<unknown>));

function Site({ children = null, required = true, id = ID as string | null }: { children?: ReactNode; required?: boolean; id?: string | null }) {
  const { common, landing } = loadMessages('fr');
  return (
    <NextIntlClientProvider locale="fr" messages={{ common, landing }} timeZone="Indian/Antananarivo">
      <ConsentProvider consentRequired={required && Boolean(id)} cookie={COOKIE} enabled={Boolean(id)}>
        {id && <Analytics measurementId={id} nonce="n0nce" buttonEvent="button_click" buttonParam="button_name" />}
        {id && <ConsentBanner />}
        {id && <ManageConsent />}
        {children}
        <a href="/x" data-track="directions">Itinéraire</a>
        <button type="button">Autre</button>
      </ConsentProvider>
    </NextIntlClientProvider>
  );
}
const accept = () => fireEvent.click(screen.getByRole('button', { name: 'Accepter' }));
const refuse = () => fireEvent.click(screen.getByRole('button', { name: 'Refuser' }));

beforeEach(() => {
  path.current = '/mg';
  document.cookie.split('; ').forEach((cookie) => (document.cookie = `${cookie.split('=')[0]}=; max-age=0; path=/`));
});
afterEach(() => {
  delete win.dataLayer;
  delete win.gtag;
  document.head.querySelectorAll('script').forEach((script) => script.remove());
});

describe('choix lu par le serveur (LCP)', () => {
  const html = (initialChoice?: 'unknown' | 'granted' | 'denied') => {
    const { common, landing } = loadMessages('fr');
    return renderToString(
      <NextIntlClientProvider locale="fr" messages={{ common, landing }} timeZone="Indian/Antananarivo">
        <ConsentProvider consentRequired cookie={COOKIE} enabled {...(initialChoice && { initialChoice })}>
          <ConsentBanner />
        </ConsentProvider>
      </NextIntlClientProvider>,
    );
  };
  it('sans choix mémorisé, le bandeau est déjà dans le HTML rendu par le serveur', () => {
    expect(html('unknown')).toContain('role="dialog"');
  });
  it('avec un choix mémorisé, aucun bandeau n’est rendu', () => {
    expect(html('granted')).not.toContain('role="dialog"');
    expect(html('denied')).not.toContain('role="dialog"');
  });
  it('sans lecture du serveur, le bandeau attend le navigateur (comportement d’origine)', () => {
    expect(html()).not.toContain('role="dialog"');
  });
});

describe('avant tout choix', () => {
  it('affiche le bandeau, sans script ni file de mesure', () => {
    render(<Site />);
    expect(screen.getByRole('dialog', { name: /mesure/i })).toBeTruthy();
    expect(gtagScripts()).toHaveLength(0);
    expect(win.dataLayer).toBeUndefined();
    expect(win.gtag).toBeUndefined();
  });
  it('porte deux boutons de même poids, atteignables au clavier', () => {
    render(<Site />);
    const [yes, no] = [screen.getByRole('button', { name: 'Accepter' }), screen.getByRole('button', { name: 'Refuser' })];
    expect(yes.className).toBe(no.className);
    expect(yes.tabIndex).toBeGreaterThanOrEqual(0);
    expect(no.tabIndex).toBeGreaterThanOrEqual(0);
    expect(screen.getByRole('dialog').getAttribute('aria-modal')).not.toBe('true');
  });
  it('ne mesure pas les clics', () => {
    render(<Site />);
    fireEvent.click(screen.getByText('Itinéraire'));
    track('button_click', { button_name: 'x' });
    expect(win.dataLayer).toBeUndefined();
  });
});

describe('refus', () => {
  it('ferme le bandeau, mémorise le choix, et ne charge rien', () => {
    render(<Site />);
    refuse();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(parseChoice(document.cookie, COOKIE.name)).toBe('denied');
    fireEvent.click(screen.getByText('Itinéraire'));
    expect(gtagScripts()).toHaveLength(0);
    expect(win.dataLayer).toBeUndefined();
  });
  it('survit au rechargement', () => {
    const first = render(<Site />);
    refuse();
    first.unmount();
    render(<Site />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(gtagScripts()).toHaveLength(0);
  });
});

describe('accord', () => {
  it('charge gtag avec le nonce de la requête et envoie la page vue', () => {
    render(<Site />);
    accept();
    const [script] = gtagScripts();
    expect(gtagScripts()).toHaveLength(1);
    expect(script?.src).toBe(`https://www.googletagmanager.com/gtag/js?id=${ID}`);
    expect(script?.nonce || script?.getAttribute('nonce')).toBe('n0nce');
    expect(events()).toContainEqual(['config', ID, { send_page_view: false }]);
    expect(events()).toContainEqual(['event', 'page_view', expect.objectContaining({ page_path: '/mg' })]);
    expect(parseChoice(document.cookie, COOKIE.name)).toBe('granted');
  });
  it('envoie une page vue à chaque changement de page, sans recharger le script', () => {
    const view = render(<Site />);
    accept();
    path.current = '/fr/olona';
    view.rerender(<Site />);
    expect(events().filter((entry) => entry[1] === 'page_view').map((entry) => (entry[2] as { page_path: string }).page_path)).toEqual(['/mg', '/fr/olona']);
    expect(gtagScripts()).toHaveLength(1);
  });
  it('mesure le clic sur un élément marqué, pas sur les autres', () => {
    render(<Site />);
    accept();
    fireEvent.click(screen.getByText('Autre'));
    fireEvent.click(screen.getByText('Itinéraire'));
    const clicks = events().filter((entry) => entry[1] === 'button_click');
    expect(clicks).toEqual([['event', 'button_click', { button_name: 'directions' }]]);
  });
  it('reprend sans bandeau au rechargement quand le choix est mémorisé', () => {
    const first = render(<Site />);
    accept();
    first.unmount();
    delete win.dataLayer;
    render(<Site />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(gtagScripts()).toHaveLength(1);
  });
});

const GTM = 'GTM-TEST1234';
const gtmScripts = () => [...document.querySelectorAll<HTMLScriptElement>('script[src*="googletagmanager.com/gtm.js"]')];
/** Chargeur GA4 direct (`gtag/js`) : `gtagScripts` compte aussi `gtm.js`, qui vient du même hôte. */
const ga4Scripts = () => document.querySelectorAll('script[src*="/gtag/js"]');
const layer = () => (win.dataLayer ?? []) as unknown[];
/** Site avec un conteneur Google Tag Manager, seul ou avec un identifiant GA4 (le conteneur l'emporte). */
function GtmSite({ ga4 }: { ga4?: string }) {
  const { common, landing } = loadMessages('fr');
  return (
    <NextIntlClientProvider locale="fr" messages={{ common, landing }} timeZone="Indian/Antananarivo">
      <ConsentProvider consentRequired cookie={COOKIE} enabled>
        <Analytics gtmId={GTM} measurementId={ga4} nonce="n0nce" buttonEvent="button_click" buttonParam="button_name" />
        <ConsentBanner />
        <ManageConsent />
        <a href="/x" data-track="directions">Itinéraire</a>
      </ConsentProvider>
    </NextIntlClientProvider>
  );
}

describe('conteneur Google Tag Manager', () => {
  it('ne charge rien avant le choix', () => {
    render(<GtmSite />);
    expect(screen.getByRole('dialog')).toBeTruthy();
    expect(gtmScripts()).toHaveLength(0);
    expect(gtagScripts()).toHaveLength(0);
    expect(win.dataLayer).toBeUndefined();
  });
  it('après l’accord, charge le conteneur avec le nonce, Consent Mode posé avant le script', () => {
    render(<GtmSite />);
    accept();
    const [script] = gtmScripts();
    expect(gtmScripts()).toHaveLength(1);
    expect(script?.src).toBe(`https://www.googletagmanager.com/gtm.js?id=${GTM}`);
    expect(script?.nonce || script?.getAttribute('nonce')).toBe('n0nce');
    const [first, second, third] = layer();
    expect(Array.from(first as ArrayLike<unknown>)).toEqual(['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }]);
    expect(Array.from(second as ArrayLike<unknown>)).toEqual(['consent', 'update', { analytics_storage: 'granted' }]);
    expect(third).toMatchObject({ event: 'gtm.js' });
    expect(layer()).toContainEqual(expect.objectContaining({ event: 'page_view', page_path: '/mg' }));
  });
  it('le conteneur remplace GA4 en direct : pas de double comptage', () => {
    render(<GtmSite ga4={ID} />);
    accept();
    expect(gtmScripts()).toHaveLength(1);
    expect(ga4Scripts()).toHaveLength(0);
  });
  it('envoie les clics marqués comme évènements nommés du conteneur', () => {
    render(<GtmSite />);
    accept();
    fireEvent.click(screen.getByText('Itinéraire'));
    expect(layer()).toContainEqual({ event: 'button_click', button_name: 'directions' });
  });
  it('au retrait de l’accord : refuse la mesure, retire le script et vide la file', () => {
    render(<GtmSite />);
    accept();
    const queue = layer();
    document.cookie = '_ga=GA1.1.1; path=/';
    fireEvent.click(screen.getByRole('button', { name: /choix/i }));
    expect(gtmScripts()).toHaveLength(0);
    expect(win.dataLayer).toBeUndefined();
    expect(document.cookie).not.toMatch(/_ga/);
    expect(Array.from(queue.at(-1) as ArrayLike<unknown>)).toEqual(['consent', 'update', { analytics_storage: 'denied' }]);
  });
});

describe('retrait de l’accord', () => {
  it('arrête l’envoi, retire le script et efface les cookies de mesure', () => {
    render(<Site />);
    accept();
    document.cookie = '_ga=GA1.1.1; path=/';
    document.cookie = `_ga_ABC123XYZ9=GS2; path=/`;
    document.cookie = 'autre=garde; path=/';
    fireEvent.click(screen.getByRole('button', { name: /choix/i }));
    expect(gtagScripts()).toHaveLength(0);
    expect(win.dataLayer).toBeUndefined();
    expect(document.cookie).not.toMatch(/_ga/);
    expect(document.cookie).toContain('autre=garde');
    expect(screen.getByRole('dialog')).toBeTruthy();
    track('button_click', { button_name: 'x' });
    fireEvent.click(screen.getByText('Itinéraire'));
    expect(win.dataLayer).toBeUndefined();
  });
  it('refuser après avoir accepté coupe aussi tout', () => {
    render(<Site />);
    accept();
    fireEvent.click(screen.getByRole('button', { name: /choix/i }));
    refuse();
    expect(gtagScripts()).toHaveLength(0);
    expect(parseChoice(document.cookie, COOKIE.name)).toBe('denied');
  });
});

describe('sans identifiant de mesure, ou sans consentement exigé', () => {
  it('sans identifiant : ni bandeau, ni bouton, ni script', () => {
    render(<Site id={null} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('button', { name: /choix/i })).toBeNull();
    expect(gtagScripts()).toHaveLength(0);
  });
  it('consentement non exigé : mesure sans bandeau', () => {
    render(<Site required={false} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(gtagScripts()).toHaveLength(1);
  });
});

describe('cookies', () => {
  it('lit un choix inconnu ou falsifié comme « unknown »', () => {
    expect(parseChoice('', COOKIE.name)).toBe('unknown');
    expect(parseChoice('fjkm_consent=peut-etre', COOKIE.name)).toBe('unknown');
    expect(parseChoice('a=1; fjkm_consent=granted; b=2', COOKIE.name)).toBe('granted');
  });
  it('efface les cookies de mesure sur le domaine et ses parents, jamais les autres', () => {
    const jar = { cookie: '' };
    const writes: string[] = [];
    Object.defineProperty(jar, 'cookie', { get: () => '_ga=1; _ga_X=2; _gid=3; fjkm_consent=granted', set: (value: string) => void writes.push(value) });
    clearMeasurementCookies(jar as unknown as Document, 'www.eglise.example.org');
    const cleared = writes.map((write) => write.split('=')[0]);
    expect(new Set(cleared)).toEqual(new Set(['_ga', '_ga_X', '_gid']));
    expect(writes.some((write) => write.includes('domain=.eglise.example.org'))).toBe(true);
    expect(writes.every((write) => /max-age=0|expires=/i.test(write))).toBe(true);
  });
});

describe('la page reste utilisable pendant que le bandeau est ouvert', () => {
  it('ne bloque pas le contenu (pas de focus piégé ni de masque)', () => {
    render(<Site><main><a href="/y">Lien</a></main></Site>);
    act(() => screen.getByText('Lien').focus());
    expect(document.activeElement?.textContent).toBe('Lien');
  });
});
