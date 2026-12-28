'use client';

import { useEffect, useRef } from 'react';
import styles from './LoadingMark.module.css';
import { useReducedMotion } from './useReducedMotion';

/**
 * L'arche du site qui se dessine en boucle (gsap) : l'attente se voit sans un mot. Le texte « chargement » reste annoncé aux
 * lecteurs d'écran par la page ; avec le mouvement réduit, l'arche reste tracée, immobile.
 */
export function LoadingMark() {
  const svg = useRef<SVGSVGElement>(null);
  const reduced = useReducedMotion();

  useEffect(() => {
    const node = svg.current;
    if (reduced || !node) return undefined;
    let cancelled = false;
    let timeline: { kill(): void } | undefined;
    void import('gsap')
      .then(({ gsap }) => {
        const [outer, inner] = [...node.querySelectorAll('path')];
        if (cancelled || !outer || !inner) return;
        timeline = gsap
          .timeline({ repeat: -1, repeatDelay: 0.35 })
          .fromTo(outer, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.1, ease: 'power2.inOut' })
          .fromTo(inner, { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.8, ease: 'power2.inOut' }, '-=0.5')
          .to([outer, inner], { opacity: 0, duration: 0.45, delay: 0.5 })
          .set([outer, inner], { opacity: 1 });
      })
      // Un décor qui échoue ne casse pas la page : l'arche reste tracée.
      .catch(() => undefined);
    return () => {
      cancelled = true;
      timeline?.kill();
    };
  }, [reduced]);

  return (
    <svg ref={svg} className={styles.mark} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <path d="M4 30V14a12 12 0 0 1 24 0v16" pathLength={1} />
      <path d="M11 30V16a5 5 0 0 1 10 0v14" pathLength={1} />
    </svg>
  );
}
