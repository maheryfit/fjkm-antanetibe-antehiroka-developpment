import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { useTranslations } from 'use-intl';
import { MAP_VIEW } from '../../config/maps';
import { moveByKey, toPercent, toPosition, type Position } from './geo';
import styles from './MapField.module.css';

interface Props {
  /** Valeurs saisies, telles qu'elles sont dans les champs latitude et longitude. */
  lat: string;
  lng: string;
  onMove: (position: Position) => void;
}

/** Carte de contrôle (BO-72) : repère déplaçable à la souris ou aux flèches ; les champs restent saisissables. */
export function MapField({ lat, lng, onMove }: Props) {
  const t = useTranslations('admin.places');
  const map = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const typed = lat.trim() !== '' && lng.trim() !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng));
  const point: Position = typed ? { lat: Number(lat), lng: Number(lng) } : MAP_VIEW.centre;
  // Le dessin reste centré où il l'était : c'est le repère qui bouge, jusqu'à ce qu'on recentre.
  const [view, setView] = useState({ ...point, span: MAP_VIEW.span, aspect: MAP_VIEW.aspect });
  const { x, y } = toPercent(point, view);

  const drop = (event: PointerEvent) => {
    const box = map.current?.getBoundingClientRect();
    if (!box?.width) return;
    onMove(toPosition({ x: ((event.clientX - box.left) / box.width) * 100, y: ((event.clientY - box.top) / box.height) * 100 }, view));
  };
  const onKeyDown = (event: KeyboardEvent) => {
    const next = moveByKey(point, event.key, view, event.shiftKey);
    if (!next) return;
    event.preventDefault();
    onMove(next);
  };
  const zoom = (factor: number) => setView((current) => ({ ...current, span: Math.min(MAP_VIEW.maxSpan, Math.max(MAP_VIEW.minSpan, current.span * factor)) }));

  return (
    <figure className={styles.figure}>
      <div
        ref={map}
        className={styles.map}
        onPointerDown={(event) => {
          if ((event.target as HTMLElement).closest('[data-control]')) return;
          dragging.current = true;
          event.currentTarget.setPointerCapture?.(event.pointerId);
          drop(event);
        }}
        onPointerMove={(event) => dragging.current && drop(event)}
        onPointerUp={() => (dragging.current = false)}
      >
        {x >= 0 && x <= 100 && y >= 0 && y <= 100 && (
          <button type="button" className={styles.pin} style={{ insetInlineStart: `${x}%`, insetBlockStart: `${y}%` }} aria-label={t('pin')} aria-describedby="map-help" onKeyDown={onKeyDown}>
            <span aria-hidden="true">✝</span>
          </button>
        )}
        <div className={styles.controls} data-control>
          <button type="button" aria-label={t('zoomIn')} onClick={() => zoom(MAP_VIEW.zoomStep)}>
            +
          </button>
          <button type="button" aria-label={t('zoomOut')} onClick={() => zoom(1 / MAP_VIEW.zoomStep)}>
            −
          </button>
          <button type="button" aria-label={t('recentre')} onClick={() => setView((current) => ({ ...current, ...point }))}>
            ◎
          </button>
        </div>
      </div>
      <figcaption id="map-help" className={styles.help}>
        {t('mapHelp')}
      </figcaption>
    </figure>
  );
}
