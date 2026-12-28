'use client';

import { useEffect, useRef } from 'react';
import styles from './AnimatedLabel.module.css';
import { useReducedMotion } from './useReducedMotion';

const DOTS = [0, 1, 2];

/**
 * Le texte de chargement, animé (gsap) : les mots apparaissent l'un après l'autre et les points de suspension rebondissent.
 * Décoratif : le texte entier est lu aux lecteurs d'écran par ailleurs (voir RouteLoader).
 */
export function AnimatedLabel({ text }: { text: string }) {
  const root = useRef<HTMLSpanElement>(null);
  const reduced = useReducedMotion();
  const words = text.replace(/…$/, '').split(' ').filter(Boolean);

  useEffect(() => {
    const node = root.current;
    if (reduced || !node) return undefined;
    let cancelled = false;
    const tweens: { kill(): void }[] = [];
    void import('gsap')
      .then(({ gsap }) => {
        if (cancelled) return;
        tweens.push(
          gsap.from(node.querySelectorAll('[data-word]'), {
            opacity: 0,
            y: 12,
            duration: 0.5,
            ease: 'power2.out',
            stagger: 0.07,
          }),
        );
        tweens.push(
          gsap.to(node.querySelectorAll('[data-dot]'), {
            y: -6,
            duration: 0.35,
            ease: 'sine.inOut',
            yoyo: true,
            repeat: -1,
            stagger: 0.15,
          }),
        );
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      for (const tween of tweens) tween.kill();
    };
  }, [text, reduced]);

  return (
    <span ref={root} aria-hidden="true">
      {words.map((word, index) => (
        <span key={`${word}-${index}`} data-word="" className={styles.word}>
          {word}{' '}
        </span>
      ))}
      {DOTS.map((dot) => (
        <span key={dot} data-dot="" className={styles.dot}>
          .
        </span>
      ))}
    </span>
  );
}
