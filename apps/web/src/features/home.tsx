import {
  CONTENT_TAGS,
  publicDepartmentSchema,
  publicPlaceSchema,
  publicTimelineWithEntriesSchema,
  type PublicTimelineWithEntries,
} from '@fjkm/contracts';
import { z } from 'zod';
import { HomeSections } from '../components/HomeSections';
import { JsonLd } from '../components/JsonLd';
import { LegacyHashRedirect } from '../components/LegacyHashRedirect';
import { AREA, LOGO_PATH, PARENT_CHURCH, SCHEMA_CONTEXT, SHARE_IMAGE } from '../config/seo';
import { publicGet } from '../lib/api';
import { load } from '../lib/load';
import { siteLocales } from '../lib/locales';
import { assetUrl, pageUrl } from '../lib/seo';
import { tagsOf } from '../lib/tags';
import { readJubilees } from './jubilees';
import { readMusicians, readPastors } from './people';
import { readSite } from './site';

/** Sections of the home page are extras: one that cannot be read is left out, the page stays up. */
const optional = <T,>(read: Promise<{ data: T }>): Promise<T | undefined> =>
  read.then(
    (result) => result.data,
    () => undefined,
  );

export async function HomeView({ locale }: { locale: string }) {
  const { data, meta } = await load(() => readSite(locale));
  const { source } = await siteLocales();
  const timeline = (key: 'building' | 'town-church') =>
    optional(
      publicGet(`/timelines/${key}`, publicTimelineWithEntriesSchema, {
        locale,
        tags: tagsOf(CONTENT_TAGS.timeline(key), locale),
      }),
    );
  const [place, building, life, pastors, departments, jubilees, musicians] = await Promise.all([
    // Sans lieu principal publié, l'accueil et ses données structurées restent valables.
    optional(publicGet('/places/main', publicPlaceSchema, { locale, tags: tagsOf(CONTENT_TAGS.places, locale) })),
    timeline('building'),
    timeline('town-church'),
    optional(readPastors(locale)),
    optional(
      publicGet('/departments', z.array(publicDepartmentSchema), {
        locale,
        tags: tagsOf(CONTENT_TAGS.departments, locale),
      }),
    ),
    optional(readJubilees(locale)),
    optional(readMusicians(locale)),
  ]);
  const church = {
    '@context': SCHEMA_CONTEXT,
    '@type': ['Church', 'Organization'],
    name: data.profile.name,
    // Forme longue (nom + région) : la paroisse voisine d'Ambatolampy partage « Fitiavana » et « Antehiroka », seul « Antanetibe » distingue.
    alternateName: `${data.profile.name} ${AREA.name}`,
    url: pageUrl(source, '/'),
    inLanguage: locale,
    parentOrganization: {
      '@type': 'Organization',
      name: PARENT_CHURCH.name,
      url: PARENT_CHURCH.url,
      sameAs: PARENT_CHURCH.sameAs,
    },
    containedInPlace: { '@type': 'Place', name: AREA.name, sameAs: AREA.sameAs },
    // Le logo (carré) alimente la fiche de résultat de Google ; l'image large sert d'illustration.
    logo: assetUrl(LOGO_PATH),
    image: assetUrl(SHARE_IMAGE.path),
    ...(place?.address && { address: place.address }),
    ...(place && { geo: { '@type': 'GeoCoordinates', latitude: place.lat, longitude: place.lng } }),
  };
  const website = {
    '@context': SCHEMA_CONTEXT,
    '@type': 'WebSite',
    name: data.profile.name,
    url: pageUrl(source, '/'),
    inLanguage: locale,
  };
  return (
    <>
      <JsonLd data={church} />
      <JsonLd data={website} />
      <LegacyHashRedirect locale={locale} />
      <HomeSections
        site={data}
        meta={meta}
        locale={locale}
        place={place}
        building={building as PublicTimelineWithEntries | undefined}
        life={life as PublicTimelineWithEntries | undefined}
        pastors={pastors}
        musicians={musicians}
        departments={departments}
        jubilee={jubilees && [...jubilees].sort((a, b) => b.n - a.n)[0]}
        // Dans la langue source seulement : les autres langues gardent l'accueil d'avant, jusqu'à décision contraire.
        enhanced={locale === source}
      />
    </>
  );
}
