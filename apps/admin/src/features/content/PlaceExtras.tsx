import { Button, useToast } from '@fjkm/ui';
import { useId } from 'react';
import { useTranslations } from 'use-intl';
import { directionsLink, embedCode, mapsLink } from '../../config/maps';
import styles from '../manage.module.css';
import type { Dto } from './config';

function Copy({ label, value }: { label: string; value: string }) {
  const t = useTranslations('admin.places');
  const toast = useToast();
  const id = useId();
  const copy = () =>
    navigator.clipboard.writeText(value).then(
      () => toast({ text: t('copied') }),
      () => toast({ text: t('copyFailed') }),
    );
  return (
    <div className={styles.copy}>
      <label htmlFor={id}>{label}</label>
      <input id={id} readOnly value={value} onFocus={(event) => event.target.select()} />
      <Button variant="secondary" size="sm" aria-label={`${t('copy')} ${label}`} onClick={() => void copy()}>
        {t('copy')}
      </Button>
    </div>
  );
}

/** Sous la fiche d'un lieu enregistré : coordonnées d'exemple signalées (BO-74), liens et code à copier (BO-73). */
export function PlaceExtras({ place }: { place: Dto }) {
  const t = useTranslations('admin.places');
  const lat = Number(place.lat);
  const lng = Number(place.lng);
  const data = { name: place.name, type: place.type, address: place.address, lat, lng, hours: place.hours };
  return (
    <section className={styles.group} aria-label={t('share')}>
      {!place.coordinatesConfirmed && (
        <p className={styles.alert} role="note">
          {t('unconfirmed')}
        </p>
      )}
      <Copy label={t('mapsLink')} value={mapsLink(lat, lng)} />
      <Copy label={t('directions')} value={directionsLink(lat, lng)} />
      <Copy label={t('embed')} value={embedCode(lat, lng, String(place.name))} />
      <Copy label={t('json')} value={JSON.stringify(data)} />
    </section>
  );
}
