// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { whenIdle } from '../src/motion/idle';

const TIMEOUT = 500;
const win = window as Window & { requestIdleCallback?: unknown; cancelIdleCallback?: unknown };

afterEach(() => {
  vi.useRealTimers();
  Reflect.deleteProperty(win, 'requestIdleCallback');
  Reflect.deleteProperty(win, 'cancelIdleCallback');
});

describe('whenIdle : le décor attend la page chargée et le navigateur inactif', () => {
  it('sans requestIdleCallback, attend le délai puis exécute', () => {
    vi.useFakeTimers();
    const task = vi.fn();
    whenIdle(task, TIMEOUT);
    vi.advanceTimersByTime(TIMEOUT - 1);
    expect(task).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(task).toHaveBeenCalledOnce();
  });

  it('avec requestIdleCallback, passe le délai maximal et exécute quand le navigateur est inactif', () => {
    const request = vi.fn((callback: () => void) => {
      callback();
      return 1;
    });
    win.requestIdleCallback = request;
    win.cancelIdleCallback = vi.fn();
    const task = vi.fn();
    whenIdle(task, TIMEOUT);
    expect(request).toHaveBeenCalledWith(expect.any(Function), { timeout: TIMEOUT });
    expect(task).toHaveBeenCalledOnce();
  });

  it('annulé, n’exécute jamais la tâche', () => {
    vi.useFakeTimers();
    const task = vi.fn();
    const cancel = whenIdle(task, TIMEOUT);
    cancel();
    vi.advanceTimersByTime(TIMEOUT * 2);
    expect(task).not.toHaveBeenCalled();
  });

  it('avant la fin du chargement, attend l’événement load', () => {
    vi.useFakeTimers();
    Object.defineProperty(document, 'readyState', { configurable: true, get: () => 'loading' });
    const task = vi.fn();
    whenIdle(task, TIMEOUT);
    vi.advanceTimersByTime(TIMEOUT * 2);
    expect(task).not.toHaveBeenCalled();
    window.dispatchEvent(new Event('load'));
    vi.advanceTimersByTime(TIMEOUT);
    expect(task).toHaveBeenCalledOnce();
    Reflect.deleteProperty(document, 'readyState');
  });
});
