type Sender = (name: string, params?: Record<string, unknown>) => void;

let sender: Sender | null = null;

/** Branché par le composant de mesure tant que l'accord est donné ; sans lui, `track` ne fait rien. */
export function bindTracker(next: Sender | null): void {
  sender = next;
}

export function track(name: string, params?: Record<string, unknown>): void {
  sender?.(name, params);
}
