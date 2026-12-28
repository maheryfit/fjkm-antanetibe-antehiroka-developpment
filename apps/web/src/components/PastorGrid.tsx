'use client';

import { useId, useRef, useState, type ReactNode } from 'react';

interface Props {
  /** Les cartes, dans l'ordre d'affichage (des `<li>`) ; celles à replier portent `hidden` et `data-older` dès le rendu du serveur. */
  children: ReactNode;
  /** Texte du bouton qui montre ou cache les cartes repliées (avec leur nombre). */
  label: string;
  /** Bouton avant ou après la grille, selon que les cartes repliées sont au début ou à la fin. */
  button: 'before' | 'after';
  id?: string;
}

/**
 * Les pasteurs dans UNE seule grille : les plus anciens en font partie mais sont masqués par défaut, donc dépliés ils
 * s'alignent avec les autres, rangée par rangée. Le texte reste dans le HTML (attribut `hidden`) ; sans script le bouton ne
 * fait rien, et la page de tous les pasteurs reste atteignable par son lien.
 */
export function PastorGrid({ children, label, button, id }: Props) {
  const [open, setOpen] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const generated = useId();
  const listId = id ?? generated;
  const toggle = () => {
    const next = !open;
    setOpen(next);
    for (const card of list.current?.querySelectorAll<HTMLElement>('[data-older]') ?? []) card.hidden = !next;
  };
  const control = (
    <button
      type="button"
      className={`pastors__toggle pastors__toggle--${button}`}
      aria-expanded={open}
      aria-controls={listId}
      onClick={toggle}
    >
      {label}
    </button>
  );
  return (
    <>
      {button === 'before' && control}
      <ol ref={list} id={listId} className="pastors">
        {children}
      </ol>
      {button === 'after' && control}
    </>
  );
}
