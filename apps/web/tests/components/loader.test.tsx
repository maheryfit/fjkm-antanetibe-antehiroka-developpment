// @vitest-environment jsdom
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RouteLoader, loadingScreenFor } from '../../src/motion/RouteLoader';
import { renderIn } from './render';

const played: string[] = [];
const scene = (name: string) => ({
  create: vi.fn(async () => ({
    play: async (_seconds: number, onProgress: (p: number) => void) => {
      played.push(name);
      onProgress(1);
    },
    stop: () => undefined,
    dispose: () => played.push(`${name}:dispose`),
  })),
});
vi.mock('../../src/motion/scenes/church.js', () => scene('church'));
vi.mock('../../src/motion/scenes/prayer.js', () => scene('prayer'));
vi.mock('../../src/motion/scenes/dove.js', () => scene('dove'));

const motion = (reduce: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduce, addEventListener: () => undefined, removeEventListener: () => undefined }));

beforeEach(() => {
  played.length = 0;
  motion(false);
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({}) as never);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Un lien du site, comme ceux que Next rend : le clic ne recharge pas la page. */
const link = (href: string, title?: string) => {
  const anchor = document.createElement('a');
  anchor.href = href;
  if (title) anchor.dataset.loaderTitle = title;
  anchor.addEventListener('click', (event) => {
    event.preventDefault();
    if (anchor.origin === window.location.origin) window.history.pushState({}, '', href);
  });
  document.body.append(anchor);
  return anchor;
};
const click = (anchor: HTMLAnchorElement, init: object = {}) =>
  act(async () => {
    fireEvent.click(anchor, { button: 0, ...init });
  });

describe('quel écran pour quelle page', () => {
  it('église pour un sampana, prière pour une année et les olona, colombe pour les jobily', () => {
    expect(loadingScreenFor('/mg/sampana/sa')).toMatchObject({ scene: 'church', message: 'church', seconds: 2.3 });
    expect(loadingScreenFor('/fr/fiainana/12')).toMatchObject({ scene: 'prayer', message: 'entry', seconds: 2.6 });
    expect(loadingScreenFor('/en/fiangonana/3')).toMatchObject({ scene: 'prayer', message: 'entry' });
    expect(loadingScreenFor('/mg/olona')).toMatchObject({ scene: 'prayer', message: 'people' });
    expect(loadingScreenFor('/mg/jobily')).toMatchObject({ scene: 'dove', message: 'jubilee', seconds: 3 });
  });
  it('aucun pour les autres pages', () => {
    for (const path of ['/mg', '/mg/sampana', '/mg/fiainana', '/mg/olona/x', '/mg/toerana', '/mg/mpitandrina', '/api/legacy/b2']) expect(loadingScreenFor(path)).toBeUndefined();
  });
});

describe('écran de chargement', () => {
  it('s’ouvre au clic avec le nom de la page, joue la scène puis se ferme', async () => {
    renderIn('mg', <RouteLoader />);
    const anchor = link('/mg/sampana/sa', 'SA');
    await click(anchor);
    expect(screen.getByRole('status').textContent).toContain('Eo am-panorenana ny tantaran’ny SA…');
    await waitFor(() => expect(played).toEqual(['church']));
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull(), { timeout: 3000 });
    anchor.remove();
  });
  it('compte les photos de la page ouverte avant de se fermer', async () => {
    renderIn('mg', <RouteLoader />);
    const main = document.createElement('main');
    const image = document.createElement('img');
    Object.defineProperty(image, 'complete', { value: false });
    main.append(image);
    document.body.append(main);
    await click(link('/mg/jobily'));
    await waitFor(() => expect(screen.getByRole('status').textContent).toContain('Sary 0/1'));
    await act(async () => {
      fireEvent.load(image);
    });
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull(), { timeout: 3000 });
    expect(played).toEqual(['dove']);
    main.remove();
  });
  it('se ferme avec la touche Échap', async () => {
    renderIn('fr', <RouteLoader />);
    await click(link('/fr/olona'));
    expect(screen.getByRole('status')).toBeTruthy();
    await act(async () => {
      fireEvent.keyDown(document, { key: 'Escape' });
    });
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('n’apparaît pas avec le mouvement réduit', async () => {
    motion(true);
    renderIn('mg', <RouteLoader />);
    await click(link('/mg/jobily'));
    expect(screen.queryByRole('status')).toBeNull();
  });
  it('n’apparaît pas pour un clic qui ouvre ailleurs ni vers un autre site', async () => {
    renderIn('mg', <RouteLoader />);
    await click(link('/mg/jobily'), { ctrlKey: true });
    await click(link('https://evil.test/mg/jobily'));
    expect(screen.queryByRole('status')).toBeNull();
  });
});
