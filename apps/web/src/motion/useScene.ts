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
 * Cycle de vie d'une scène décorative : montée seulement si le mouvement est accepté et WebGL disponible,
 * en pause hors écran, libérée au démontage. Les options doivent être stables (définies au niveau du module).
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
    let release = () => {};
    void load()
      .then(async ({ create }) => {
        if (cancelled) return;
        const scene = await create(canvasElement, hostElement, { reduced: false });
        if (cancelled) {
          scene.dispose();
          return;
        }
        const detach = onReady?.(scene);
        const resize = new ResizeObserver(() => scene.resize());
        resize.observe(hostElement);
        const visible = new IntersectionObserver((entries) => {
          if (!entries.some((entry) => entry.isIntersecting)) {
            scene.stop();
            return;
          }
          scene.start();
          onVisible?.(scene);
        });
        visible.observe(hostElement);
        release = () => {
          detach?.();
          resize.disconnect();
          visible.disconnect();
          scene.dispose();
        };
      })
      // Un décor qui échoue ne casse pas la page : l'erreur est signalée au navigateur (et à la supervision).
      .catch((error: unknown) => window.reportError?.(error));
    return () => {
      cancelled = true;
      release();
    };
  }, [reduced, load, onVisible, onReady]);

  return { host, canvas };
}
