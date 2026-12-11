/** Projection linéaire de la carte schématique du prototype : suffisante à l'échelle d'un quartier. */
export interface Position {
  lat: number;
  lng: number;
}
export interface MapView extends Position {
  /** Largeur de la carte, en degrés de longitude. */
  span: number;
  /** Hauteur / largeur du dessin. */
  aspect: number;
}

const PRECISION = 100_000;
/** Un pas de clavier vaut ce centième de la largeur ; dix fois plus avec Majuscule. */
const STEPS_PER_SPAN = 100;
const BIG_STEP = 10;
const MOVES: Record<string, [number, number] | undefined> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

const round = (value: number) => Math.round(value * PRECISION) / PRECISION;
const clamp = (value: number, limit: number) => Math.min(limit, Math.max(-limit, value));
const bounded = (lat: number, lng: number): Position => ({ lat: round(clamp(lat, 90)), lng: round(clamp(lng, 180)) });

/** Position d'un point sur le dessin, en pourcentages depuis le coin haut gauche. */
export const toPercent = (point: Position, view: MapView) => ({
  x: 50 + ((point.lng - view.lng) / view.span) * 100,
  y: 50 - ((point.lat - view.lat) / (view.span * view.aspect)) * 100,
});

export const toPosition = ({ x, y }: { x: number; y: number }, view: MapView): Position =>
  bounded(view.lat - ((y - 50) / 100) * view.span * view.aspect, view.lng + ((x - 50) / 100) * view.span);

/** Déplacement du repère par les flèches ; `undefined` pour toute autre touche. */
export function moveByKey(from: Position, key: string, view: MapView, big: boolean): Position | undefined {
  const move = MOVES[key];
  if (!move) return undefined;
  const step = (view.span / STEPS_PER_SPAN) * (big ? BIG_STEP : 1);
  return bounded(from.lat + move[1] * step * view.aspect, from.lng + move[0] * step);
}
