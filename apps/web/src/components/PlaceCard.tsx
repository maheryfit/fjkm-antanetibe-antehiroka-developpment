import type { PublicPlace } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { directionsUrl, mapEmbedUrl } from '../config/maps';
import { Locator } from './Locator';
import { MapEmbed } from './MapEmbed';

interface Props {
  place: PublicPlace;
  locale: string;
  mapUrl: string;
  /** Carte OpenStreetMap intégrée à la place du schéma et du bouton « afficher la carte » (pour l'instant dans la langue source seulement). */
  enhanced?: boolean | undefined;
}

export function PlaceCard({ place, locale, mapUrl, enhanced = false }: Props) {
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
        {enhanced ? (
          <p className="cap">{map('mapNote')}</p>
        ) : (
          <MapEmbed
            src={mapUrl}
            title={t('mapTitle', { name: place.name })}
            button={t('showMap')}
            notice={t('mapNotice')}
          />
        )}
      </div>
      <figure className="map__fig">
        {enhanced ? (
          // Carte OpenStreetMap (gratuite, sans clé ni dépendance) : chargée par le navigateur à l'approche de l'écran.
          <iframe
            className="map__frame"
            src={mapEmbedUrl(place.lat, place.lng, undefined)}
            title={map('frameTitle', { name: place.name })}
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            sandbox="allow-scripts allow-same-origin allow-popups"
          />
        ) : (
          <Locator name={place.name} />
        )}
      </figure>
    </section>
  );
}
