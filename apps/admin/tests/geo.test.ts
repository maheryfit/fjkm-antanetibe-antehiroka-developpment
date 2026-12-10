import { describe, expect, it } from 'vitest';
import { moveByKey, toPercent, toPosition, type MapView } from '../src/features/content/geo';

const view: MapView = { lat: -18.8, lng: 47.4, span: 0.01, aspect: 0.5 };

describe('carte des lieux', () => {
  it('place le centre au milieu et fait l’aller-retour pixel ↔ coordonnées', () => {
    expect(toPercent({ lat: -18.8, lng: 47.4 }, view)).toEqual({ x: 50, y: 50 });
    const point = toPosition({ x: 75, y: 25 }, view);
    expect(point).toEqual({ lat: -18.79875, lng: 47.4025 });
    const back = toPercent(point, view);
    expect([Math.round(back.x), Math.round(back.y)]).toEqual([75, 25]);
  });
  it('déplace au clavier d’un pas, dix fois plus loin avec Majuscule, et ignore les autres touches', () => {
    const start = { lat: -18.8, lng: 47.4 };
    expect(moveByKey(start, 'ArrowRight', view, false)).toEqual({ lat: -18.8, lng: 47.4001 });
    expect(moveByKey(start, 'ArrowUp', view, true)).toEqual({ lat: -18.7995, lng: 47.4 });
    expect(moveByKey(start, 'a', view, false)).toBeUndefined();
  });
  it('ne sort jamais des bornes terrestres', () => {
    expect(toPosition({ x: 100, y: 0 }, { lat: 90, lng: 180, span: 1, aspect: 1 })).toEqual({ lat: 90, lng: 180 });
  });
});
