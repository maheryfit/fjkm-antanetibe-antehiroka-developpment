import type { PublicPlace } from '@fjkm/contracts';
import { useTranslations } from 'next-intl';
import { directionsUrl } from '../config/maps';
import { MapEmbed } from './MapEmbed';
import styles from './Blocks.module.css';

export function PlaceCard({ place, locale, mapUrl }: { place: PublicPlace; locale: string; mapUrl: string }) {
  const t = useTranslations('landing.place');
  const directions = directionsUrl(place.lat, place.lng);
  return (
    <section className={styles.section} lang={place.locale === locale ? undefined : place.locale}>
      <h2>{place.name}</h2>
      <dl className={styles.pairs}>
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
      {place.notes && <p>{place.notes}</p>}
      {!place.coordinatesConfirmed && <p className={styles.muted}>{t('unconfirmed')}</p>}
      <a className={styles.button} href={directions} target="_blank" rel="noopener noreferrer" data-track="directions">
        {t('directions')}
      </a>
      <MapEmbed src={mapUrl} title={t('mapTitle', { name: place.name })} button={t('showMap')} notice={t('mapNotice')} />
    </section>
  );
}
