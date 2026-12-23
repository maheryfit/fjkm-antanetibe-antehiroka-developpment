'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { TimelineApi } from './scenes/timeline.js';
import { useScene } from './useScene';
import styles from './Scene.module.css';

const load = () => import('./scenes/timeline.js');

/** Part de la liste déjà parcourue (0 à 1) : 0 tant que son début est au bas de l'écran. */
export function scrollProgress({ top, height }: { top: number; height: number }, viewport: number): number {
  if (height <= 0) return 0;
  return Math.min(1, Math.max(0, (viewport - top) / (height + viewport)));
}

/**
 * Le temple se construit au fil de la frise `target` : la caméra suit le défilement, et la maquette prend l'étape du jalon qui
 * passe au milieu de l'écran (`stages` : l'étape de chaque ligne de la liste, -1 avant la première église), comme sur l'accueil.
 */
export function TimelineScene({ target, stages = [] }: { target: string; stages?: readonly number[] }) {
  const latest = useRef(stages);
  useEffect(() => {
    latest.current = stages;
  }, [stages]);
  const follow = useCallback(
    (scene: TimelineApi) => {
      const list = document.getElementById(target);
      const update = () => {
        if (list) scene.setProgress(scrollProgress(list.getBoundingClientRect(), window.innerHeight));
      };
      update();
      window.addEventListener('scroll', update, { passive: true });
      const rows = list ? [...list.children] : [];
      scene.setStage(latest.current[0] ?? -1);
      const middle =
        typeof IntersectionObserver === 'undefined'
          ? undefined
          : new IntersectionObserver(
              (entries) => {
                for (const entry of entries) if (entry.isIntersecting) scene.setStage(latest.current[rows.indexOf(entry.target)] ?? -1);
              },
              { rootMargin: '-45% 0px -45% 0px' },
            );
      for (const row of rows) middle?.observe(row);
      return () => {
        window.removeEventListener('scroll', update);
        middle?.disconnect();
      };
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
