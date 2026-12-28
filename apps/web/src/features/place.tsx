import { CONTENT_TAGS, publicPlaceSchema } from '@fjkm/contracts';
import { cache } from 'react';
import { PlaceCard } from '../components/PlaceCard';
import { webEnv } from '../config/env';
import { mapEmbedUrl } from '../config/maps';
import { publicGet } from '../lib/api';
import { load } from '../lib/load';
import { siteLocales } from '../lib/locales';
import { tagsOf } from '../lib/tags';

export const readMainPlace = cache((locale: string) =>
  load(() => publicGet('/places/main', publicPlaceSchema, { locale, tags: tagsOf(CONTENT_TAGS.places, locale) })),
);

export async function PlaceView({ locale }: { locale: string }) {
  const { data } = await readMainPlace(locale);
  const { source } = await siteLocales();
  return (
    <PlaceCard
      place={data}
      locale={locale}
      mapUrl={mapEmbedUrl(data.lat, data.lng, webEnv().mapsEmbedKey)}
      enhanced={locale === source}
    />
  );
}
