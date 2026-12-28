'use client';

import { useTranslations } from 'next-intl';
import { LoadingMark } from '../motion/LoadingMark';

const CARDS = [0, 1, 2];
const LINES = [0, 1, 2, 3];

/**
 * Squelette de la page en attente : des blocs qui scintillent à la place du contenu (même dégradé que les images), pour
 * que l'attente se voie et que le contenu n'arrive pas par à-coups. Le texte « chargement » est annoncé aux lecteurs d'écran.
 */
export function PageSkeleton({ variant }: { variant: 'home' | 'detail' }) {
  const t = useTranslations('common');
  return (
    <main className={`skpage skpage--${variant}`} aria-busy="true">
      {/* `aria-live` plutôt que `role="status"` : l'écran de chargement (RouteLoader) est déjà le « status » de la page. */}
      <p aria-live="polite" className="vh-current">
        {t('loading')}
      </p>
      <LoadingMark />
      <span className="sk sk--kicker" aria-hidden="true" />
      <span className="sk sk--title" aria-hidden="true" />
      {LINES.map((line) => (
        <span key={line} className="sk sk--line" aria-hidden="true" />
      ))}
      <div className="skgrid" aria-hidden="true">
        {CARDS.map((card) => (
          <span key={card} className="sk sk--card" />
        ))}
      </div>
    </main>
  );
}
