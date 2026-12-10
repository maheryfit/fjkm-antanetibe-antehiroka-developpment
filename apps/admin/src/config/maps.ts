/** Adresses Google Maps proposées à la copie sur la fiche d'un lieu (BO-73). */
const MAPS = 'https://www.google.com/maps';
const EMBED_ZOOM = 17;
const EMBED_SIZE = { width: 600, height: 400 };

export const mapsLink = (lat: number, lng: number): string => `${MAPS}?q=${lat},${lng}`;
export const directionsLink = (lat: number, lng: number): string => `${MAPS}/dir/?api=1&destination=${lat},${lng}`;

const attribute = (text: string) => text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);

/** Code à coller sur un autre site : du texte à copier, jamais inséré dans cette page. */
export const embedCode = (lat: number, lng: number, title: string): string =>
  `<iframe src="${mapsLink(lat, lng)}&z=${EMBED_ZOOM}&output=embed" width="${EMBED_SIZE.width}" height="${EMBED_SIZE.height}" style="border:0" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="${attribute(title)}"></iframe>`;

/** Carte de contrôle : centre proposé (l'église, section « Toerana » du prototype) et échelles permises, en degrés. */
export const MAP_VIEW = { centre: { lat: -18.834934, lng: 47.467408 }, span: 0.01, minSpan: 0.0005, maxSpan: 0.5, zoomStep: 0.6, aspect: 0.5 };
