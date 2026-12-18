// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeroScene } from '../../src/motion/HeroScene';
import { C } from '../../src/motion/scenes/palette.js';

// Le délai d'attente de l'inactivité est une configuration : les tests n'attendent pas.
vi.mock('../../src/config/scenes', () => ({ sceneIdleTimeoutMs: 0 }));

const scenes: { disposed: boolean; started: number }[] = [];
const create = vi.fn(async () => {
  const scene = { disposed: false, started: 0 };
  scenes.push(scene);
  return { resize: () => undefined, start: () => (scene.started += 1), stop: () => undefined, dispose: () => (scene.disposed = true) };
});
vi.mock('../../src/motion/scenes/hero.js', () => ({ create }));

const motion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: reduce && query.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined }));
const webgl = (available: boolean) => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => (available ? ({} as never) : null));

beforeEach(() => {
  scenes.length = 0;
  create.mockClear();
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(private readonly callback: (entries: { isIntersecting: boolean }[]) => void) {}
      observe() {
        this.callback([{ isIntersecting: true }]);
      }
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const view = () =>
  render(
    <HeroScene>
      <h1>Titre</h1>
    </HeroScene>,
  );
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

describe('scène d’ouverture', () => {
  it('avec le mouvement réduit, aucune scène ne démarre et le texte est là', async () => {
    motion(true);
    webgl(true);
    view();
    await settle();
    expect(screen.getByRole('heading').textContent).toBe('Titre');
    expect(create).not.toHaveBeenCalled();
  });
  it('sans WebGL, rendu statique sans erreur', async () => {
    motion(false);
    webgl(false);
    view();
    await settle();
    expect(screen.getByRole('heading')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();
  });
  it('monte la scène à la demande, la démarre à l’écran et la libère au démontage', async () => {
    motion(false);
    webgl(true);
    const { unmount, container } = view();
    await waitFor(() => expect(scenes).toHaveLength(1));
    await waitFor(() => expect(scenes[0]?.started).toBe(1));
    expect(container.querySelector('canvas')?.closest('[aria-hidden="true"]')).toBeTruthy();
    unmount();
    expect(scenes[0]?.disposed).toBe(true);
  });
  it('marque le conteneur « en attente » (scintillement) jusqu’au démarrage de la scène, puis le retire', async () => {
    motion(false);
    webgl(true);
    const { container } = view();
    const host = container.querySelector<HTMLElement>('.hero__scene');
    expect(host?.dataset.scene).toBe('pending');
    await waitFor(() => expect(scenes[0]?.started).toBe(1));
    expect(host?.dataset.scene).toBeUndefined();
  });
  it('avec le mouvement réduit, le conteneur n’est jamais marqué « en attente »', async () => {
    motion(true);
    webgl(true);
    const { container } = view();
    await settle();
    expect(container.querySelector<HTMLElement>('.hero__scene')?.dataset.scene).toBeUndefined();
  });
  it('en double montage (mode strict), une seule scène reste vivante', async () => {
    motion(false);
    webgl(true);
    render(
      <StrictMode>
        <HeroScene>
          <h1>Titre</h1>
        </HeroScene>
      </StrictMode>,
    );
    await settle();
    expect(scenes.filter((scene) => !scene.disposed)).toHaveLength(1);
  });
  it('prend ses couleurs dans les jetons du design', () => {
    expect(C).toMatchObject({ brand: 0x6b4a2f, background: 0xfaf7f0, accent: 0x2f6b5e, ink: 0x2c2a24, stone: 0xf0ebe0 });
  });
});
