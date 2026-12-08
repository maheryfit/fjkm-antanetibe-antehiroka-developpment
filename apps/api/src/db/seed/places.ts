import { and, eq } from 'drizzle-orm';
import type { Database } from '../client.js';
import { places } from '../schema/index.js';

/**
 * L'église : position et adresse de la section « Toerana » du prototype de la landing, qui donne la position exacte
 * (« Tonga lafatra ny toeran’ny fiangonana ») ; horaires du prototype du back office. Le parking, qui n'existe que
 * dans le back office avec une position d'exemple, reste un brouillon non confirmé.
 */
const PLACES = [
  {
    name: 'FJKM Antanetibe Fitiavana',
    type: 'church',
    address: 'Antanetibe, kaominina Antehiroka, distrika Ambohidratrimo, faritra Analamanga, Madagasikara',
    lat: '-18.834934',
    lng: '47.467408',
    hours: 'Alahady 08:00 · Alakamisy 18:00',
    notes: 'Ny FJKM Antanetibe Fitiavana dia any Antanetibe, ao amin’ny kaominina Antehiroka, eo anelanelan’ny Antananarivo sy Ivato. Ivato: 4 km eo ho eo, mianavaratra. Antananarivo: 10 km eo ho eo, mianatsimo-atsinanana.',
    isMain: true,
    status: 'published',
    coordinatesConfirmed: true,
  },
  {
    name: 'Fiantsonana fiara',
    type: 'parking',
    address: 'Eo akaikin’ny fiangonana',
    lat: '-18.850300',
    lng: '47.483600',
    hours: null,
    notes: null,
    isMain: false,
    status: 'draft',
    coordinatesConfirmed: false,
  },
] as const;

/** Idempotent : un lieu déjà présent (même nom et même type) n'est pas réécrit, pour garder les corrections de l'équipe. */
export async function seedPlaces(db: Database, ids: () => string, now: Date = new Date()): Promise<number> {
  return db.transaction(async (tx) => {
    for (const place of PLACES) {
      const [existing] = await tx.select({ id: places.id }).from(places).where(and(eq(places.name, place.name), eq(places.type, place.type)));
      if (existing) continue;
      await tx.insert(places).values({
        id: ids(),
        ...place,
        publishedAt: place.status === 'published' ? now : null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      });
    }
    return (await tx.select({ id: places.id }).from(places)).length;
  });
}
