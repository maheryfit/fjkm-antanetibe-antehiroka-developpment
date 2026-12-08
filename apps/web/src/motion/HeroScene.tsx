'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useReducedMotion } from './useReducedMotion';
import { hasWebGL } from './webgl';
import styles from './HeroScene.module.css';

/**
 * Ouverture de l'accueil : le texte (`children`) est rendu par le serveur et reste lisible sans script.
 * La scène 3D est un décor ajouté après coup, seulement si le mouvement est accepté et WebGL disponible ;
 * elle est chargée à la demande, mise en pause hors écran et libérée au démontage.
 */
export function HeroScene({ children }: { children: ReactNode }) {
  const host = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const hostElement = host.current;
    const canvasElement = canvas.current;
    if (reduced || !hostElement || !canvasElement || !hasWebGL()) return undefined;
    let cancelled = false;
    let release = () => {};
    void import('./scenes/hero.js')
      .then(async ({ create }) => {
        if (cancelled) return;
        const scene = await create(canvasElement, hostElement, { reduced: false });
        if (cancelled) {
          scene.dispose();
          return;
        }
        const resize = new ResizeObserver(() => scene.resize());
        resize.observe(hostElement);
        const visible = new IntersectionObserver((entries) => (entries.some((entry) => entry.isIntersecting) ? scene.start() : scene.stop()));
        visible.observe(hostElement);
        release = () => {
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
  }, [reduced]);

  return (
    <div className={styles.hero}>
      <div className={styles.content}>{children}</div>
      <div ref={host} className={styles.scene} aria-hidden="true">
        <canvas ref={canvas} />
      </div>
    </div>
  );
}
