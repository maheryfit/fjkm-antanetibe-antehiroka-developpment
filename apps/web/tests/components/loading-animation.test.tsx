// @vitest-environment jsdom
import { render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PageSkeleton } from '../../src/components/PageSkeleton';
import { AnimatedLabel } from '../../src/motion/AnimatedLabel';
import { LoadingMark } from '../../src/motion/LoadingMark';
import { renderIn } from './render';

const motion = (reduce: boolean) =>
  vi.stubGlobal('matchMedia', () => ({
    matches: reduce,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
afterEach(() => vi.unstubAllGlobals());

describe('arche de chargement (gsap)', () => {
  it('se dessine en boucle : gsap pose le décalage du tracé sur les deux chemins', async () => {
    motion(false);
    const { container } = render(<LoadingMark />);
    const paths = [...container.querySelectorAll('path')];
    expect(paths).toHaveLength(2);
    await waitFor(() =>
      expect(paths.every((path) => (path.getAttribute('style') ?? '').includes('stroke-dashoffset'))).toBe(true),
    );
  });
  it('est décorative : cachée aux lecteurs d’écran, tracée et immobile avec le mouvement réduit', async () => {
    motion(true);
    const { container } = render(<LoadingMark />);
    expect(container.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    await new Promise((resolve) => setTimeout(resolve, 30));
    for (const path of container.querySelectorAll('path')) expect(path.getAttribute('style')).toBeNull();
  });
  it('le squelette de page la montre sans perdre le texte annoncé aux lecteurs d’écran', () => {
    const { container } = renderIn('fr', <PageSkeleton variant="detail" />);
    expect(container.querySelector('svg path')).not.toBeNull();
    expect(screen.getByText('Chargement…').getAttribute('aria-live')).toBe('polite');
  });
});

describe('texte de chargement animé (gsap)', () => {
  it('découpe le texte en mots et en trois points, décoratifs', () => {
    motion(true);
    const { container } = render(<AnimatedLabel text="L’histoire se construit…" />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
    expect([...container.querySelectorAll('[data-word]')].map((word) => word.textContent?.trim())).toEqual([
      'L’histoire',
      'se',
      'construit',
    ]);
    expect(container.querySelectorAll('[data-dot]')).toHaveLength(3);
  });
  it('anime les mots et les points quand le mouvement est accepté', async () => {
    motion(false);
    const { container } = render(<AnimatedLabel text="Building the story…" />);
    await waitFor(() =>
      expect(container.querySelector('[data-word]')?.getAttribute('style') ?? '').toContain('opacity'),
    );
    await waitFor(() =>
      expect(container.querySelector('[data-dot]')?.getAttribute('style') ?? '').toContain('transform'),
    );
  });
});
