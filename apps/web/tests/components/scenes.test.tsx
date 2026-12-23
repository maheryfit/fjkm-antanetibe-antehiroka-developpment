// @vitest-environment jsdom
import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JubileeScene } from '../../src/motion/JubileeScene';
import { TimelineScene, scrollProgress } from '../../src/motion/TimelineScene';

// Le délai d'attente de l'inactivité est une configuration : les tests n'attendent pas.
vi.mock('../../src/config/scenes', () => ({ sceneIdleTimeoutMs: 0 }));

const calls: string[] = [];
const api = (name: string) => ({
  resize: () => undefined,
  start: () => calls.push(`${name}:start`),
  stop: () => undefined,
  dispose: () => calls.push(`${name}:dispose`),
});
vi.mock('../../src/motion/scenes/jubilee.js', () => ({ create: vi.fn(async () => ({ ...api('jubilee'), converge: () => calls.push('jubilee:converge') })) }));
vi.mock('../../src/motion/scenes/timeline.js', () => ({ create: vi.fn(async () => ({ ...api('timeline'), setStage: (stage: number) => calls.push(`timeline:stage:${stage}`), setProgress: (p: number) => calls.push(`timeline:${p}`) })) }));

const motion = (reduce: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: reduce, addEventListener: () => undefined, removeEventListener: () => undefined }));

beforeEach(() => {
  calls.length = 0;
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({}) as never);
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

describe('particules du jubilé', () => {
  it('convergent quand elles arrivent à l’écran, et sont libérées au démontage', async () => {
    motion(false);
    const { unmount, container } = render(<JubileeScene />);
    await waitFor(() => expect(calls).toContain('jubilee:converge'));
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    unmount();
    expect(calls).toContain('jubilee:dispose');
  });
  it('ne sont ni téléchargées ni créées tant que la section n’est pas à l’écran', async () => {
    motion(false);
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    const { create } = await import('../../src/motion/scenes/jubilee.js');
    vi.mocked(create).mockClear();
    render(<JubileeScene />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(create).not.toHaveBeenCalled();
  });
  it('restent absentes avec le mouvement réduit', async () => {
    motion(true);
    render(<JubileeScene />);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(calls).toEqual([]);
  });
});

describe('construction du temple', () => {
  it('mesure l’avancement du défilement entre 0 et 1', () => {
    expect(scrollProgress({ top: 800, height: 1000 }, 800)).toBe(0);
    expect(scrollProgress({ top: -100, height: 1000 }, 800)).toBe(0.5);
    expect(scrollProgress({ top: -2000, height: 1000 }, 800)).toBe(1);
    expect(scrollProgress({ top: 0, height: 0 }, 800)).toBe(0);
  });
  it('prend l’étape du jalon qui passe au milieu de l’écran, comme sur l’accueil', async () => {
    motion(false);
    // Chaque ligne observée passe au milieu : la dernière observée décide.
    vi.stubGlobal('IntersectionObserver', class {
      constructor(private readonly callback: (entries: { isIntersecting: boolean; target: Element }[]) => void) {}
      observe(target: Element) {
        this.callback([{ isIntersecting: true, target }]);
      }
      disconnect() {}
    });
    const list = document.createElement('ol');
    list.id = 'frise-liste';
    list.innerHTML = '<li></li><li></li><li></li>';
    document.body.append(list);
    render(<TimelineScene target="frise-liste" stages={[-1, 0, 2]} />);
    await waitFor(() => expect(calls).toContain('timeline:stage:2'));
    expect(calls).toContain('timeline:stage:-1');
    list.remove();
  });
  it('suit le défilement de la liste et se libère au démontage', async () => {
    motion(false);
    const list = document.createElement('ol');
    list.id = 'frise-liste';
    document.body.append(list);
    const { unmount } = render(<TimelineScene target="frise-liste" />);
    await waitFor(() => expect(calls.some((call) => /^timeline:[0-9.]+$/.test(call))).toBe(true));
    unmount();
    expect(calls).toContain('timeline:dispose');
    list.remove();
  });
});
