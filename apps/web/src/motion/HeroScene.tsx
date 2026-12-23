'use client';

import type { ReactNode } from 'react';
import { useScene } from './useScene';

/**
 * Three.js tourne dans un Web Worker quand le navigateur le permet (OffscreenCanvas) : ni son chargement ni son animation ne
 * bloquent la page. Sinon, ou si le worker échoue, la même scène tourne sur la page, comme avant (voir heroWorker.ts).
 */
const load = () => import('./heroWorker');

/** Ouverture de l'accueil : le texte (`children`) est rendu par le serveur ; la scène 3D n'est qu'un décor. */
export function HeroScene({ children }: { children: ReactNode }) {
  const { host, canvas } = useScene({ load, probe: false });
  return (
    <section className="hero">
      <div ref={host} className="hero__scene" aria-hidden="true">
        <canvas ref={canvas} />
        {/* Still picture shown when motion is reduced. */}
        <div className="fallback">
          <svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMax meet">
            <path fill="var(--color-brand)" d="M0,300 V150 A60 60 0 0 1 120,150 V300Z" />
            <path fill="var(--color-action)" d="M128,300 V84 A36 36 0 0 1 200,84 V300Z" />
            <path fill="var(--color-text-muted)" d="M208,300 V170 A76 76 0 0 1 360,170 V300Z" />
            <path fill="var(--color-text)" d="M368,300 V110 A44 44 0 0 1 456,110 V300Z" />
          </svg>
        </div>
      </div>
      <div className="hero__content">{children}</div>
    </section>
  );
}
