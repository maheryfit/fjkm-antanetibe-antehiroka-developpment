'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '../button/Button';
import styles from './Toaster.module.css';

export interface Toast {
  text: string;
  tone?: 'success' | 'danger';
  action?: { label: string; run: () => void };
}
type Shown = Toast & { id: number };

const SHOWN_MS = 5000;
/** Plus long quand il propose d'annuler (DESIGN.md §3.8). */
const SHOWN_WITH_ACTION_MS = 8000;
const STACK = 3;

const ToastContext = createContext<((toast: Toast) => void) | null>(null);

export function useToast(): (toast: Toast) => void {
  const value = useContext(ToastContext);
  if (!value) throw new Error('Toaster absent');
  return value;
}

function Item({ toast, closeLabel, onDone }: { toast: Shown; closeLabel: string; onDone: (id: number) => void }) {
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = setTimeout(() => onDone(toast.id), toast.action ? SHOWN_WITH_ACTION_MS : SHOWN_MS);
    return () => clearTimeout(timer);
  }, [held, toast, onDone]);

  return (
    <div
      className={styles.toast}
      data-tone={toast.tone ?? 'success'}
      onMouseEnter={() => setHeld(true)}
      onMouseLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span aria-hidden="true">{toast.tone === 'danger' ? '⚠' : '✓'}</span>
      <span>{toast.text}</span>
      {toast.action && (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            toast.action?.run();
            onDone(toast.id);
          }}
        >
          {toast.action.label}
        </Button>
      )}
      <Button size="sm" variant="ghost" onClick={() => onDone(toast.id)}>
        {closeLabel}
      </Button>
    </div>
  );
}

export function Toaster({ closeLabel, children }: { closeLabel: string; children: ReactNode }) {
  const [toasts, setToasts] = useState<Shown[]>([]);
  const next = useRef(0);
  const show = useCallback((toast: Toast) => {
    next.current += 1;
    const shown = { ...toast, id: next.current };
    setToasts((list) => [...list, shown].slice(-STACK));
  }, []);
  const done = useCallback((id: number) => setToasts((list) => list.filter((toast) => toast.id !== id)), []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className={styles.region} aria-live="polite">
        {toasts.map((toast) => (
          <Item key={toast.id} toast={toast} closeLabel={closeLabel} onDone={done} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
