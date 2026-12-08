'use client';

import { useEffect, useRef } from 'react';
import type { SceneApi } from './scenes/hero.js';
import { useReducedMotion } from './useReducedMotion';
import { hasWebGL } from './webgl';

type Factory<S extends SceneApi> = (canvas: HTMLCanvasElement, host: HTMLElement, options: { reduced: boolean }) => Promise<S>;

interface Options<S extends SceneApi> {
  /** Charge le module de la scène à la demande : Three.js n'entre pas dans le JavaScript initial. */
  load: () => Promise<{ create: Factory<S> }>;
  /** La scène arrive à l'écran. */
  onVisible?: (scene: S) => void;
  /** La scène est prête ; rend de quoi défaire ses branchements. */
  onReady?: (scene: S) => () => void;
}

/**
 * Cycle de vie d'une scène décorative : seulement si le mouvement est accepté et WebGL disponible ; chargée la
 * première fois qu'elle arrive à l'écran, en pause hors écran, libérée au démontage. Les options doivent être
 * stables (définies au niveau du module).
 */
export function useScene<S extends SceneApi>({ load, onVisible, onReady }: Options<S>) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const hostElement = host.current;
    const canvasElement = canvas.current;
    if (reduced || !hostElement || !canvasElement || !hasWebGL()) return undefined;
    let cancelled = false;
    let requested = false;
    let onScreen = false;
    let scene: S | undefined;
    let detach = () => {};
    let resize: ResizeObserver | undefined;

    const run = (ready: S) => {
      if (!onScreen) {
        ready.stop();
        return;
      }
      ready.start();
      onVisible?.(ready);
    };
    const mount = () =>
      void load()
        .then(async ({ create }) => {
          if (cancelled) return;
          const created = await create(canvasElement, hostElement, { reduced: false });
          if (cancelled) {
            created.dispose();
            return;
          }
          scene = created;
          detach = onReady?.(created) ?? detach;
          resize = new ResizeObserver(() => created.resize());
          resize.observe(hostElement);
          run(created);
        })
        // Un décor qui échoue ne casse pas la page : l'erreur est signalée au navigateur (et à la supervision).
        .catch((error: unknown) => window.reportError?.(error));

    const visibility = new IntersectionObserver((entries) => {
      onScreen = entries.some((entry) => entry.isIntersecting);
      if (scene) run(scene);
      else if (onScreen && !requested) {
        requested = true;
        mount();
      }
    });
    visibility.observe(hostElement);

    return () => {
      cancelled = true;
      visibility.disconnect();
      resize?.disconnect();
      detach();
      scene?.dispose();
    };
  }, [reduced, load, onVisible, onReady]);

  return { host, canvas };
}
