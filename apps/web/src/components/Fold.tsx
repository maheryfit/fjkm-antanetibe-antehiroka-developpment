import type { ReactNode } from 'react';

/** Texte replié : il reste dans le HTML (lu par les moteurs de recherche et sans script), l'internaute l'ouvre d'un geste. */
export function Fold({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="fold">
      <summary className="fold__summary">{label}</summary>
      <div className="fold__body">{children}</div>
    </details>
  );
}
