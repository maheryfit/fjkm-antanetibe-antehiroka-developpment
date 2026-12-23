import type { SceneApi } from './scenes/hero.js';
import { hasWebGL } from './webgl';

/** Même signature que la scène du héro : `useScene` ne voit pas la différence. */
interface Options {
  reduced: boolean;
}

/** Au-delà, le worker est jugé muet : la scène repasse sur le fil principal. */
const READY_TIMEOUT_MS = 10_000;

/** Vrai si le navigateur sait dessiner du WebGL depuis un worker (OffscreenCanvas transférable). */
export function canRenderInWorker(): boolean {
  return typeof Worker !== 'undefined' && typeof OffscreenCanvas !== 'undefined' && 'transferControlToOffscreen' in HTMLCanvasElement.prototype;
}

/** Sans WebGL (ni worker ni page), aucune scène : le conteneur garde son image fixe, comme avant. */
const NO_SCENE: SceneApi = { resize: () => {}, start: () => {}, stop: () => {}, dispose: () => {} };

/** La même scène, sur le fil principal de la page (navigateur sans worker de dessin, ou worker en échec). */
async function onPage(canvas: HTMLCanvasElement, host: HTMLElement, options: Options): Promise<SceneApi> {
  if (!hasWebGL()) return NO_SCENE;
  return (await import('./scenes/hero.js')).create(canvas, host, options);
}

const viewState = (host: HTMLElement) => ({
  w: host.clientWidth || 1,
  h: host.clientHeight || 1,
  dpr: window.devicePixelRatio || 1,
  scrollY: window.scrollY,
  vh: window.innerHeight,
});

/**
 * Scène du héro dessinée dans un Web Worker : Three.js ne bloque plus la page pendant son chargement ni son animation. Le canvas
 * de React reste intact : le worker reçoit un canvas frère, de sorte que, si le worker échoue, la scène repart sur le fil
 * principal avec le canvas d'origine (un canvas déjà transféré ne peut plus servir).
 */
export async function create(canvas: HTMLCanvasElement, host: HTMLElement, options: Options): Promise<SceneApi> {
  if (!canRenderInWorker()) return onPage(canvas, host, options);
  const stage = document.createElement('canvas');
  stage.setAttribute('aria-hidden', 'true');
  canvas.after(stage);
  // Masqué par son style (et non `hidden`) : site.css impose `display: block` aux canvas du héro, ce qui annulerait l'attribut.
  canvas.style.display = 'none';
  const restore = () => {
    stage.remove();
    canvas.style.display = '';
  };

  let worker: Worker | undefined;
  try {
    const offscreen = stage.transferControlToOffscreen();
    worker = new Worker(new URL('./scenes/hero.worker.js', import.meta.url), { type: 'module' });
    const channel = worker;
    await new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => reject(new Error('worker de la scène : délai dépassé')), READY_TIMEOUT_MS);
      channel.onmessage = (event: MessageEvent<{ type: string; message?: string }>) => {
        window.clearTimeout(timer);
        if (event.data.type === 'ready') resolve();
        else reject(new Error(event.data.message ?? 'worker de la scène : échec'));
      };
      channel.onerror = (event) => {
        window.clearTimeout(timer);
        reject(new Error(event.message || 'worker de la scène : erreur'));
      };
      channel.postMessage({ type: 'init', canvas: offscreen, reduced: options.reduced, state: viewState(host) }, [offscreen]);
    });
  } catch (error) {
    // Aucun décor perdu : le même dessin repart sur la page.
    worker?.terminate();
    restore();
    window.reportError?.(error);
    return onPage(canvas, host, options);
  }

  const live = worker;
  // Après le démarrage, une erreur du worker est signalée au navigateur (et à la supervision) comme pour les autres décors.
  live.onmessage = (event: MessageEvent<{ type: string; message?: string }>) => {
    if (event.data.type === 'error') window.reportError?.(new Error(event.data.message));
  };
  live.onerror = (event) => window.reportError?.(new Error(event.message));

  const abort = new AbortController();
  const { signal } = abort;
  let frame = 0;
  let pointer: { x: number; y: number } | undefined;
  const flush = () => {
    frame = 0;
    if (pointer) live.postMessage({ type: 'pointermove', x: pointer.x, y: pointer.y });
    pointer = undefined;
  };
  window.addEventListener(
    'pointermove',
    (event) => {
      pointer = { x: (event.clientX / window.innerWidth - 0.5) * 2, y: (event.clientY / window.innerHeight - 0.5) * 2 };
      if (!frame) frame = window.requestAnimationFrame(flush);
    },
    { signal, passive: true },
  );
  window.addEventListener('scroll', () => live.postMessage({ type: 'scroll', state: { scrollY: window.scrollY, vh: window.innerHeight } }), { signal, passive: true });
  // Clic sur la cloche : coordonnées normalisées dans le canvas, comme dans la scène sur la page.
  host.parentElement?.addEventListener(
    'pointerdown',
    (event) => {
      const rect = stage.getBoundingClientRect();
      live.postMessage({
        type: 'pointerdown',
        x: ((event.clientX - rect.left) / rect.width) * 2 - 1,
        y: -((event.clientY - rect.top) / rect.height) * 2 + 1,
      });
    },
    { signal },
  );

  return {
    resize: () => live.postMessage({ type: 'resize', state: viewState(host) }),
    start: () => {
      live.postMessage({ type: 'resize', state: viewState(host) });
      live.postMessage({ type: 'start' });
    },
    stop: () => live.postMessage({ type: 'stop' }),
    dispose: () => {
      abort.abort();
      if (frame) window.cancelAnimationFrame(frame);
      live.postMessage({ type: 'dispose' });
      // Le worker se ferme de lui-même ; terminate() en dernier recours, après lui avoir laissé libérer le contexte WebGL.
      window.setTimeout(() => live.terminate(), 500);
      stage.remove();
      canvas.style.display = '';
    },
  };
}
