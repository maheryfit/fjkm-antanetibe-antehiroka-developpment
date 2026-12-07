import { and, eq } from 'drizzle-orm';
import type { Database } from '../client.js';
import { places } from '../schema/index.js';

/**
 * Lieux du prototype (fjkm-backoffice/src/resources.js), tels quels : la position est un exemple (centre d'Antehiroka),
 * d'où `coordinates_confirmed = 0` jusqu'à confirmation par l'équipe. L'église est publiée comme lieu principal ;
 * le parking reste un brouillon.
 */
const PLACES = [
  {
    name: 'FJKM Antanetibe Fitiavana',
    type: 'church',
    address: 'Antehiroka, Antananarivo, Madagasikara',
    lat: '-18.850000',
    lng: '47.483000',
    hours: 'Alahady 08:00 · Alakamisy 18:00',
    notes: 'Toerana ohatra (ivon’ny kaominina Antehiroka). Ovay araka ny tena toerana.',
    isMain: true,
    status: 'published',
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
        coordinatesConfirmed: false,
        publishedAt: place.status === 'published' ? now : null,
        version: 1,
        createdAt: now,
        updatedAt: now,
      });
    }
    return (await tx.select({ id: places.id }).from(places)).length;
  });
}
