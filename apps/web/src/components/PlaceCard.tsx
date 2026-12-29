import type { PublicPlace } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { directionsUrl, mapEmbedUrl } from '../config/maps';

/** Le lieu de la paroisse : adresse, horaires, itinéraire et la carte OpenStreetMap (gratuite, sans clé), la même dans toutes les langues. */
export function PlaceCard({ place, locale }: { place: PublicPlace; locale: string }) {
  const t = useTranslations('landing.place');
  const map = useTranslations('landing.map');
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
        <p className="cap">{map('mapNote')}</p>
      </div>
      <figure className="map__fig">
        {/* Carte OpenStreetMap (gratuite, sans clé ni dépendance) : chargée par le navigateur à l'approche de l'écran. */}
        <iframe
          className="map__frame"
          src={mapEmbedUrl(place.lat, place.lng, undefined)}
          title={map('frameTitle', { name: place.name })}
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-popups"
        />
      </figure>
    </section>
  );
}
