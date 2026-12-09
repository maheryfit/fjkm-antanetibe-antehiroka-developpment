import { CONTENT_TAGS, publicPlaceSchema } from '@fjkm/contracts';
import { HomeSections } from '../components/HomeSections';
import { JsonLd } from '../components/JsonLd';
import { LegacyHashRedirect } from '../components/LegacyHashRedirect';
import { SCHEMA_CONTEXT } from '../config/seo';
import { publicGet } from '../lib/api';
import { load } from '../lib/load';
import { siteLocales } from '../lib/locales';
import { pageUrl } from '../lib/seo';
import { tagsOf } from '../lib/tags';
import { readSite } from './site';

export async function HomeView({ locale }: { locale: string }) {
  const { data, meta } = await load(() => readSite(locale));
  const { source } = await siteLocales();
  // Sans lieu principal publié, l'accueil et ses données structurées restent valables.
  const place = await publicGet('/places/main', publicPlaceSchema, { locale, tags: tagsOf(CONTENT_TAGS.places, locale) }).then(
    (result) => result.data,
    () => undefined,
  );
  const church = {
    '@context': SCHEMA_CONTEXT,
    '@type': ['Church', 'Organization'],
    name: data.profile.name,
    url: pageUrl(source, '/'),
    ...(place?.address && { address: place.address }),
    ...(place && { geo: { '@type': 'GeoCoordinates', latitude: place.lat, longitude: place.lng } }),
  };
  return (
    <>
      <JsonLd data={church} />
      <LegacyHashRedirect locale={locale} />
      <HomeSections site={data} meta={meta} locale={locale} />
    </>
  );
}
