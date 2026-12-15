import { CONTENT_TAGS, placeCreateSchema, placeListQuerySchema, placePatchSchema, type PlaceType } from '@fjkm/contracts';
import { and, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { places } from '../../../db/schema/index.js';
import { contains } from '../../../lib/list-query.js';
import type { Input, ResourceDef, Tx } from '../definition.js';

/** Précision de la colonne : la valeur comparée et écrite a la forme que la base rend. */
const COORDINATE_DECIMALS = 6;

/**
 * Un seul lieu principal publié (`uq_places_one_main`) : l'ancien cède sa place dans la même transaction, et
 * seulement quand le nouveau est publié — le site n'en perd jamais. Sa version change, pour qu'une fiche ouverte
 * ailleurs ne le rétablisse pas.
 */
async function demoteOthers(tx: Tx, keep: string): Promise<Input | undefined> {
  const others = await tx
    .select({ id: places.id })
    .from(places)
    .where(and(eq(places.isMain, true), eq(places.status, 'published'), isNull(places.deletedAt), ne(places.id, keep)))
    .for('update');
  if (others.length === 0) return undefined;
  const ids = others.map((other) => other.id);
  await tx.update(places).set({ isMain: false, version: sql`${places.version} + 1` }).where(inArray(places.id, ids));
  return { demotedMainPlaces: [ids, []] };
}

export const placesDef: ResourceDef = {
  name: 'places',
  path: '/places',
  module: 'toerana',
  translation: 'place',
  actions: { create: 'edit', delete: 'edit' },
  table: places,
  createSchema: placeCreateSchema,
  patchSchema: placePatchSchema,
  querySchema: placeListQuerySchema,
  filters: (query) => [
    contains(places.name, query['filter[name]']),
    contains(places.address, query['filter[address]']),
    typeof query['filter[type]'] === 'string' ? eq(places.type, query['filter[type]'] as PlaceType) : undefined,
  ],
  sortable: { name: places.name, type: places.type },
  defaultSort: 'name',
  search: [places.name, places.address],
  fields: ['name', 'type', 'address', 'lat', 'lng', 'hours', 'notes', 'isMain', 'coordinatesConfirmed'],
  conflictField: 'isMain',
  tags: [CONTENT_TAGS.places],
  beforeSave: async (tx, input, current) => {
    for (const key of ['lat', 'lng']) {
      const value = input[key];
      if (typeof value === 'number') input[key] = value.toFixed(COORDINATE_DECIMALS);
    }
    return input.isMain === true && current?.status === 'published' ? demoteOthers(tx, current.id) : undefined;
  },
  beforePublish: async (tx, current) => (current.isMain ? demoteOthers(tx, current.id) : undefined),
  toDto: (row) => ({
    name: row.name,
    type: row.type,
    address: row.address ?? null,
    lat: Number(row.lat),
    lng: Number(row.lng),
    hours: row.hours ?? null,
    notes: row.notes ?? null,
    isMain: Boolean(row.isMain),
    coordinatesConfirmed: Boolean(row.coordinatesConfirmed),
  }),
};
