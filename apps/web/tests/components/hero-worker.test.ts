// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// La scène sur la page (repli) est simulée : on vérifie seulement quand elle est choisie.
const pageScene = { resize: vi.fn(), start: vi.fn(), stop: vi.fn(), dispose: vi.fn() };
const pageCreate = vi.fn(async () => pageScene);
vi.mock('../../src/motion/scenes/hero.js', () => ({ create: pageCreate }));

type Message = { type: string; [key: string]: unknown };

/** Faux worker : répond à `init` par le message choisi et garde ce que la page lui envoie. */
function fakeWorker(answer: Message) {
  const instances: FakeWorker[] = [];
  class FakeWorker {
    sent: Message[] = [];
    terminated = false;
    onmessage: ((event: MessageEvent<Message>) => void) | null = null;
    onerror: ((event: ErrorEvent) => void) | null = null;
    constructor() {
      instances.push(this);
    }
    postMessage(message: Message) {
      this.sent.push(message);
      if (message.type === 'init') queueMicrotask(() => this.onmessage?.({ data: answer } as MessageEvent<Message>));
    }
    terminate() {
      this.terminated = true;
    }
  }
  vi.stubGlobal('Worker', FakeWorker);
  return instances;
}

const supportWorkerCanvas = (supported: boolean) => {
  if (supported) {
    vi.stubGlobal('OffscreenCanvas', vi.fn());
    HTMLCanvasElement.prototype.transferControlToOffscreen = vi.fn(() => ({}) as OffscreenCanvas);
  } else {
    vi.stubGlobal('OffscreenCanvas', undefined);
    Reflect.deleteProperty(HTMLCanvasElement.prototype, 'transferControlToOffscreen');
  }
};
const webgl = (available: boolean) => vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => (available ? ({} as never) : null));

// Le résultat du test WebGL est mémorisé par module : chaque test repart d'un module neuf.
const loadModule = async () => {
  vi.resetModules();
  return import('../../src/motion/heroWorker');
};
const mount = () => {
  const host = document.createElement('div');
  const parent = document.createElement('section');
  const canvas = document.createElement('canvas');
  host.append(canvas);
  parent.append(host);
  document.body.append(parent);
  return { host, canvas };
};

beforeEach(() => {
  pageCreate.mockClear();
  Object.values(pageScene).forEach((fn) => fn.mockClear());
  vi.spyOn(window, 'reportError').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('scène du héro : worker et repli', () => {
  it('sans OffscreenCanvas, le navigateur n’utilise pas de worker', async () => {
    supportWorkerCanvas(false);
    vi.stubGlobal('Worker', vi.fn());
    const { canRenderInWorker } = await loadModule();
    expect(canRenderInWorker()).toBe(false);
  });

  it('avec OffscreenCanvas et Worker, le dessin peut se faire dans un worker', async () => {
    supportWorkerCanvas(true);
    vi.stubGlobal('Worker', vi.fn());
    const { canRenderInWorker } = await loadModule();
    expect(canRenderInWorker()).toBe(true);
  });

  it('sans worker ni WebGL, aucune scène : ni erreur ni chargement de Three.js', async () => {
    supportWorkerCanvas(false);
    webgl(false);
    const { create } = await loadModule();
    const { host, canvas } = mount();
    const scene = await create(canvas, host, { reduced: false });
    expect(() => [scene.resize(), scene.start(), scene.stop(), scene.dispose()]).not.toThrow();
    expect(pageCreate).not.toHaveBeenCalled();
  });

  it('sans worker mais avec WebGL, la scène tourne sur la page, comme avant', async () => {
    supportWorkerCanvas(false);
    webgl(true);
    const { create } = await loadModule();
    const { host, canvas } = mount();
    await create(canvas, host, { reduced: false });
    expect(pageCreate).toHaveBeenCalledWith(canvas, host, { reduced: false });
  });

  it('avec un worker : le canvas d’origine est masqué, la page lui envoie l’état puis démarre et libère la scène', async () => {
    supportWorkerCanvas(true);
    const workers = fakeWorker({ type: 'ready' });
    const { create } = await loadModule();
    const { host, canvas } = mount();
    const scene = await create(canvas, host, { reduced: false });
    const [worker] = workers;
    expect(workers).toHaveLength(1);
    expect(worker?.sent[0]).toMatchObject({ type: 'init', reduced: false });
    expect(canvas.style.display).toBe('none');
    expect(host.querySelectorAll('canvas')).toHaveLength(2);
    expect(pageCreate).not.toHaveBeenCalled();

    scene.start();
    scene.stop();
    expect(worker?.sent.map((message) => message.type).slice(1)).toEqual(['resize', 'start', 'stop']);

    scene.dispose();
    expect(worker?.sent.at(-1)).toEqual({ type: 'dispose' });
    expect(canvas.style.display).toBe('');
    expect(host.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('si le worker échoue, la même scène repart sur la page avec le canvas d’origine', async () => {
    supportWorkerCanvas(true);
    webgl(true);
    const workers = fakeWorker({ type: 'error', message: 'WebGL indisponible dans le worker' });
    const { create } = await loadModule();
    const { host, canvas } = mount();
    await create(canvas, host, { reduced: false });
    expect(workers[0]?.terminated).toBe(true);
    expect(pageCreate).toHaveBeenCalledWith(canvas, host, { reduced: false });
    expect(canvas.style.display).toBe('');
    expect(host.querySelectorAll('canvas')).toHaveLength(1);
    expect(window.reportError).toHaveBeenCalled();
  });
});
