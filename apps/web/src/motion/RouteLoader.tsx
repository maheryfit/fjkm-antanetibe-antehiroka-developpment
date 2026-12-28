'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatedLabel } from './AnimatedLabel';
import type { LoadingScene } from './loading-scene';
import { useReducedMotion } from './useReducedMotion';
import { hasWebGL } from './webgl';
import styles from './RouteLoader.module.css';

type SceneName = 'church' | 'prayer' | 'dove';
interface Screen {
  scene: SceneName;
  message: 'church' | 'entry' | 'people' | 'jubilee';
  seconds: number;
}

const SCENES: Record<
  SceneName,
  () => Promise<{ create: (canvas: HTMLCanvasElement, host: HTMLElement) => Promise<LoadingScene> }>
> = {
  church: () => import('./scenes/church.js'),
  prayer: () => import('./scenes/prayer.js'),
  dove: () => import('./scenes/dove.js'),
};

// Les rythmes du prototype.
const SECONDS = { church: 2.3, prayer: 2.6, dove: 3, none: 1.2 } as const;
const PHOTOS_TIMEOUT_MS = 10_000;
const HOLD_MS = 220;
const FADE_MS = 380;

const ROUTES: [RegExp, Omit<Screen, 'seconds'>][] = [
  [/^[/][^/]+[/]sampana[/][^/]+$/, { scene: 'church', message: 'church' }],
  [/^[/][^/]+[/](fiainana|fiangonana)[/][^/]+$/, { scene: 'prayer', message: 'entry' }],
  [/^[/][^/]+[/]olona$/, { scene: 'prayer', message: 'people' }],
  [/^[/][^/]+[/]jobily$/, { scene: 'dove', message: 'jubilee' }],
];

/** Écran de chargement d'une page (chemin avec sa langue), comme dans le prototype ; aucun pour les autres. */
export function loadingScreenFor(path: string): Screen | undefined {
  if (path.startsWith('/api/')) return undefined;
  const found = ROUTES.find(([pattern]) => pattern.test(path))?.[1];
  return found && { ...found, seconds: SECONDS[found.scene] };
}

interface Run extends Screen {
  path: string;
  title: string | undefined;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Attend la nouvelle page, puis ses photos (au plus dix secondes) : l'écran se ferme sur une page complète. */
async function photosOf(
  path: string,
  onTick: (loaded: number, total: number) => void,
  cancelled: () => boolean,
): Promise<void> {
  const deadline = Date.now() + PHOTOS_TIMEOUT_MS;
  while (window.location.pathname !== path && Date.now() < deadline && !cancelled()) await sleep(50);
  const images = [...document.querySelectorAll<HTMLImageElement>('main img')];
  let loaded = 0;
  onTick(0, images.length);
  const all = images.map(
    (image) =>
      new Promise<void>((resolve) => {
        const done = () => {
          loaded += 1;
          onTick(loaded, images.length);
          resolve();
        };
        if (image.complete) {
          done();
          return;
        }
        image.addEventListener('load', done, { once: true });
        image.addEventListener('error', done, { once: true });
        // Une photo hors écran ne se chargerait pas sous l'écran de chargement.
        image.loading = 'eager';
      }),
  );
  await Promise.race([Promise.all(all), sleep(Math.max(deadline - Date.now(), 0))]);
}

/** Sans WebGL : la barre seule avance. */
const barOnly = (onProgress: (progress: number) => void) =>
  new Promise<void>((resolve) => {
    const start = performance.now();
    const frame = (now: number) => {
      const progress = Math.min(1, (now - start) / 1000 / SECONDS.none);
      onProgress(progress);
      if (progress < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });

/**
 * Écrans de chargement du prototype (église qui se construit, prière, colombe), ouverts au clic sur un lien du site.
 * La page se charge dessous ; une visite directe, le mouvement réduit et la touche Échap s'en passent.
 */
export function RouteLoader() {
  const t = useTranslations('landing.loader');
  const reduced = useReducedMotion();
  const [run, setRun] = useState<Run>();
  const [photos, setPhotos] = useState<{ loaded: number; total: number }>();
  const [leaving, setLeaving] = useState(false);
  const bar = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const canvases = useRef<Partial<Record<SceneName, HTMLCanvasElement>>>({});
  const scenes = useRef(new Map<SceneName, LoadingScene>());

  const close = useCallback(() => {
    setRun(undefined);
    setPhotos(undefined);
    setLeaving(false);
  }, []);

  useEffect(() => {
    if (reduced) return undefined;
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = (event.target as Element | null)?.closest?.('a');
      if (
        !anchor ||
        anchor.target === '_blank' ||
        anchor.origin !== window.location.origin ||
        anchor.pathname === window.location.pathname
      )
        return;
      const screen = loadingScreenFor(anchor.pathname);
      if (!screen) return;
      setPhotos(undefined);
      setLeaving(false);
      setRun({ ...screen, path: anchor.pathname, title: anchor.dataset.loaderTitle });
    };
    // En capture : avant que Next ne prenne la navigation.
    document.addEventListener('click', onClick, true);
    return () => document.removeEventListener('click', onClick, true);
  }, [reduced]);

  useEffect(() => {
    if (!run) return undefined;
    let cancelled = false;
    let scene: LoadingScene | undefined;
    const progress = (value: number) => {
      if (bar.current) bar.current.style.transform = `scaleX(${value})`;
    };
    const play = async () => {
      progress(0);
      const canvas = canvases.current[run.scene];
      if (canvas && stage.current && hasWebGL()) {
        try {
          scene = scenes.current.get(run.scene);
          if (!scene) {
            const { create } = await SCENES[run.scene]();
            scene = await create(canvas, stage.current);
            scenes.current.set(run.scene, scene);
          }
        } catch (error) {
          // La scène n'est qu'un décor : la barre prend le relais et l'erreur est signalée.
          window.reportError?.(error);
        }
      }
      if (cancelled) return;
      await (scene ? scene.play(run.seconds, progress) : barOnly(progress));
      await photosOf(
        run.path,
        (loaded, total) => !cancelled && setPhotos({ loaded, total }),
        () => cancelled,
      );
      await sleep(HOLD_MS);
      if (cancelled) return;
      setLeaving(true);
      await sleep(FADE_MS);
      if (!cancelled) close();
    };
    void play();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
    };
    document.addEventListener('keydown', onKey);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      cancelled = true;
      scene?.stop?.();
      document.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [run, close]);

  useEffect(() => {
    const cache = scenes.current;
    return () => {
      cache.forEach((scene) => scene.dispose());
      cache.clear();
    };
  }, []);

  const label = !run
    ? ''
    : run.message === 'people' || run.message === 'jubilee'
      ? t(run.message)
      : run.title
        ? t(run.message, { title: run.title })
        : t('generic');

  return (
    // Toujours monté : les scènes gardent leur zone de dessin d'une ouverture à l'autre.
    <div
      className={styles.loader}
      data-leaving={leaving || undefined}
      hidden={!run}
      role={run ? 'status' : undefined}
      aria-live="polite"
    >
      <div ref={stage} className={styles.stage} aria-hidden="true">
        {(Object.keys(SCENES) as SceneName[]).map((name) => (
          <canvas
            key={name}
            ref={(node) => {
              if (node) canvases.current[name] = node;
            }}
            hidden={run?.scene !== name}
          />
        ))}
      </div>
      <p className={styles.name}>
        <span className={styles.sr}>{label}</span>
        {label && <AnimatedLabel key={label} text={label} />}
      </p>
      <div className={styles.track} aria-hidden="true">
        <i ref={bar} />
      </div>
      <p className={styles.count}>{photos && photos.total > 0 ? t('photos', photos) : ''}</p>
    </div>
  );
}
