/** Adresses des services de cartes : les seules adresses externes écrites dans la landing. */
const GOOGLE_DIRECTIONS = 'https://www.google.com/maps/dir/?api=1';
const GOOGLE_EMBED = 'https://www.google.com/maps/embed/v1/place';
const OSM_EMBED = 'https://www.openstreetmap.org/export/embed.html';
/** Marge (en degrés) autour du point dans la carte OpenStreetMap : environ 500 m. */
const MAP_MARGIN = 0.005;

/** Sites autorisés à s'afficher dans la page (les cartes). */
export const MAP_FRAME_ORIGINS = [new URL(GOOGLE_EMBED).origin, new URL(OSM_EMBED).origin] as const;

const OSM_PAGE = 'https://www.openstreetmap.org/';
const GOOGLE_SEARCH = 'https://www.google.com/maps/search/?api=1';
/** Zoom of the OpenStreetMap page opened from the home page. */
const OSM_ZOOM = 18;

export const osmPageUrl = (lat: number, lng: number): string => `${OSM_PAGE}?mlat=${lat}&mlon=${lng}#map=${OSM_ZOOM}/${lat}/${lng}`;
export const googleMapsUrl = (lat: number, lng: number): string => `${GOOGLE_SEARCH}&query=${lat},${lng}`;

const round = (value: number) => Math.round(value * 1_000_000) / 1_000_000;

export const directionsUrl = (lat: number, lng: number): string => `${GOOGLE_DIRECTIONS}&destination=${lat},${lng}`;

/** Google Maps Embed quand une clé (restreinte au site) est fournie, OpenStreetMap sinon. */
export function mapEmbedUrl(lat: number, lng: number, key: string | undefined): string {
  if (key) return `${GOOGLE_EMBED}?key=${encodeURIComponent(key)}&q=${lat},${lng}`;
  const box = [lng - MAP_MARGIN, lat - MAP_MARGIN, lng + MAP_MARGIN, lat + MAP_MARGIN].map(round).join(',');
  return `${OSM_EMBED}?bbox=${box}&layer=mapnik&marker=${lat},${lng}`;
}
