'use client';

import { useState } from 'react';
import styles from './Blocks.module.css';

/** La carte vient d'un autre site : rien n'est demandé à ce tiers tant que la personne ne l'a pas voulu. */
export function MapEmbed({ src, title, button, notice }: { src: string; title: string; button: string; notice: string }) {
  const [shown, setShown] = useState(false);
  if (shown) {
    return <iframe className={styles.frame} src={src} title={title} referrerPolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups" />;
  }
  return (
    <div className={styles.section}>
      <p className={styles.muted}>{notice}</p>
      <button type="button" className={styles.button} onClick={() => setShown(true)} data-track="show_map">
        {button}
      </button>
    </div>
  );
}
