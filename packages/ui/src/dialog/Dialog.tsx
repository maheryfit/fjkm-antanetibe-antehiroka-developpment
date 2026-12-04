'use client';

import { useEffect, useId, useRef, type ReactNode } from 'react';
import { Button } from '../button/Button';
import styles from './Dialog.module.css';

/** `<dialog>` modal natif : le navigateur piège le focus et gère l'arrière-plan. */
function Modal({ variant, title, onClose, children }: { variant: 'sheet' | 'dialog'; title: string; onClose: () => void; children: ReactNode }) {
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
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      {children}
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
  return (
    <Modal variant="sheet" title={title} onClose={onClose}>
      {children}
      <Button variant="ghost" size="sm" onClick={onClose}>
        {closeLabel}
      </Button>
    </Modal>
  );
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
