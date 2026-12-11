'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '../button/Button';
import styles from './Dialog.module.css';

/** `<dialog>` modal natif : le navigateur piège le focus et gère l'arrière-plan. */
function Modal({ variant, title, onClose, action, children }: { variant: 'sheet' | 'dialog'; title: string; onClose: () => void; action?: ReactNode; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    (dialog?.querySelector<HTMLElement>('[data-autofocus]') ?? dialog?.querySelector<HTMLElement>('input, select, textarea'))?.focus();
    return () => {
      dialog?.close();
      opener?.focus();
    };
  }, []);

  return (
    <dialog
      ref={ref}
      className={styles.modal}
      data-variant={variant}
      aria-labelledby={titleId}
      onCancel={(event) => {
        // La fermeture reste décidée par l'appelant (saisie non enregistrée).
        event.preventDefault();
        onClose();
      }}
    >
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        {action}
      </div>
      <div className={styles.body}>{children}</div>
    </dialog>
  );
}

export interface SheetProps {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
}

export function Sheet({ title, closeLabel, onClose, children }: SheetProps) {
  const close = (
    <button type="button" className={styles.close} aria-label={closeLabel} title={closeLabel} onClick={onClose}>
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  );
  return (
    <Modal variant="sheet" title={title} onClose={onClose} action={close}>
      {children}
    </Modal>
  );
}

/** Actions of a panel form, pinned at the bottom while the fields scroll. */
export function SheetActions({ children }: { children: ReactNode }) {
  return <div className={styles.foot}>{children}</div>;
}

export interface ConfirmDialogProps {
  title: string;
  text: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}

export function ConfirmDialog({ title, text, confirmLabel, cancelLabel, onConfirm, onCancel, busy = false }: ConfirmDialogProps) {
  return (
    <Modal variant="dialog" title={title} onClose={onCancel}>
      <p className={styles.text}>{text}</p>
      <div className={styles.actions}>
        <Button variant="secondary" data-autofocus onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant="danger" loading={busy} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
