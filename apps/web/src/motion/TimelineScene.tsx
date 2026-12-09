'use client';

import { useCallback } from 'react';
import type { TimelineApi } from './scenes/timeline.js';
import { useScene } from './useScene';
import styles from './Scene.module.css';

const load = () => import('./scenes/timeline.js');

/** Part de la liste déjà parcourue (0 à 1) : 0 tant que son début est au bas de l'écran. */
export function scrollProgress({ top, height }: { top: number; height: number }, viewport: number): number {
  if (height <= 0) return 0;
  return Math.min(1, Math.max(0, (viewport - top) / (height + viewport)));
}

/** Le temple se construit au fil du défilement de la frise `target`. */
export function TimelineScene({ target }: { target: string }) {
  const follow = useCallback(
    (scene: TimelineApi) => {
      const update = () => {
        const list = document.getElementById(target);
        if (list) scene.setProgress(scrollProgress(list.getBoundingClientRect(), window.innerHeight));
      };
      update();
      window.addEventListener('scroll', update, { passive: true });
      return () => window.removeEventListener('scroll', update);
    },
    [target],
  );
  const { host, canvas } = useScene({ load, onReady: follow });
  return (
    <div ref={host} className={styles.sticky} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
