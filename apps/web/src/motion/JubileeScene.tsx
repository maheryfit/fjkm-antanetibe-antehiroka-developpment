'use client';

import type { JubileeApi } from './scenes/jubilee.js';
import { useScene } from './useScene';
import styles from './Scene.module.css';

const load = () => import('./scenes/jubilee.js');
const converge = (scene: JubileeApi) => scene.converge();

/** Particules qui forment « 150 » : décor de la section du jubilé. */
export function JubileeScene() {
  const { host, canvas } = useScene({ load, onVisible: converge });
  return (
    <div ref={host} className={styles.banner} aria-hidden="true">
      <canvas ref={canvas} />
    </div>
  );
}
