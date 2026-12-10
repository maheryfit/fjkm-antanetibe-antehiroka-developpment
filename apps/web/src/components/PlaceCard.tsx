import type { PublicPlace } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { directionsUrl } from '../config/maps';
import { Locator } from './Locator';
import { MapEmbed } from './MapEmbed';

export function PlaceCard({ place, locale, mapUrl }: { place: PublicPlace; locale: string; mapUrl: string }) {
  const t = useTranslations('landing.place');
  const directions = directionsUrl(place.lat, place.lng);
  return (
    <section className="map" lang={place.locale === locale ? undefined : place.locale}>
      <div className="map__info">
        <h2 className="h2">{place.name}</h2>
        {place.notes && <p className="lead">{place.notes}</p>}
        <dl className="map__dl">
          {place.address && (
            <div>
              <dt>{t('address')}</dt>
              <dd>{place.address}</dd>
            </div>
          )}
          {place.hours && (
            <div>
              <dt>{t('hours')}</dt>
              <dd>{place.hours}</dd>
            </div>
          )}
        </dl>
        {!place.coordinatesConfirmed && <p className="cap">{t('unconfirmed')}</p>}
        <p className="map__links">
          <a className="btn" href={directions} target="_blank" rel="noopener noreferrer" data-track="directions">
            {t('directions')}
          </a>
        </p>
        <MapEmbed src={mapUrl} title={t('mapTitle', { name: place.name })} button={t('showMap')} notice={t('mapNotice')} />
      </div>
      <figure className="map__fig">
        <Locator name={place.name} />
      </figure>
    </section>
  );
}
