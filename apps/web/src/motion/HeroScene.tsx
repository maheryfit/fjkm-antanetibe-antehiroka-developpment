'use client';

import type { ReactNode } from 'react';
import { useScene } from './useScene';
import styles from './HeroScene.module.css';

const load = () => import('./scenes/hero.js');

/** Ouverture de l'accueil : le texte (`children`) est rendu par le serveur ; la scène 3D n'est qu'un décor. */
export function HeroScene({ children }: { children: ReactNode }) {
  const { host, canvas } = useScene({ load });
  return (
    <div className={styles.hero}>
      <div className={styles.content}>{children}</div>
      <div ref={host} className={styles.scene} aria-hidden="true">
        <canvas ref={canvas} />
      </div>
    </div>
  );
}
