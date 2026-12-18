/**
 * Exécute `task` quand la page est chargée et le navigateur inactif (au plus `timeoutMs` après le chargement). Rend de quoi
 * annuler. Sans `requestIdleCallback` (Safari), une temporisation de `timeoutMs` joue le même rôle.
 */
export function whenIdle(task: () => void, timeoutMs: number): () => void {
  let cancelled = false;
  let handle: number | undefined;
  let usesIdle = false;
  const run = () => {
    if (cancelled) return;
    const go = () => {
      if (!cancelled) task();
    };
    usesIdle = typeof window.requestIdleCallback === 'function';
    handle = usesIdle ? window.requestIdleCallback(go, { timeout: timeoutMs }) : window.setTimeout(go, timeoutMs);
  };
  if (document.readyState === 'complete') run();
  else window.addEventListener('load', run, { once: true });
  return () => {
    cancelled = true;
    window.removeEventListener('load', run);
    if (handle === undefined) return;
    if (usesIdle) window.cancelIdleCallback(handle);
    else window.clearTimeout(handle);
  };
}

