import { SECONDS_PER_DAY } from '@fjkm/contracts/calendar';
import { MEASUREMENT_COOKIE_PATTERN } from '../config/analytics';

export type Choice = 'unknown' | 'granted' | 'denied';

/** Choix mémorisé ; une valeur absente ou falsifiée vaut « pas de choix » (donc aucune mesure). */
export function parseChoice(cookieHeader: string, name: string): Choice {
  const value = cookieHeader
    .split('; ')
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
  return value === 'granted' || value === 'denied' ? value : 'unknown';
}

const flags = (secure: boolean) => `; path=/; samesite=lax${secure ? '; secure' : ''}`;

/** Cookie fonctionnel : « granted » ou « denied », aucune donnée personnelle. */
export function writeChoice(doc: Pick<Document, 'cookie'>, name: string, choice: Exclude<Choice, 'unknown'>, days: number, secure: boolean): void {
  doc.cookie = `${name}=${choice}; max-age=${days * SECONDS_PER_DAY}${flags(secure)}`;
}

export function removeChoice(doc: Pick<Document, 'cookie'>, name: string, secure: boolean): void {
  doc.cookie = `${name}=; max-age=0${flags(secure)}`;
}

/** Efface les cookies de mesure (`_ga`, `_ga_*`, `_gid`) sur le domaine et ses parents ; les autres cookies restent. */
export function clearMeasurementCookies(doc: Pick<Document, 'cookie'>, hostname: string): void {
  const labels = hostname.split('.');
  const parents = labels.length > 1 ? labels.slice(0, -1).map((_, index) => `.${labels.slice(index).join('.')}`) : [];
  const domains = [undefined, hostname, ...parents];
  const names = doc.cookie.split('; ').map((part) => part.split('=')[0] ?? '').filter((name) => MEASUREMENT_COOKIE_PATTERN.test(name));
  for (const name of names) {
    for (const domain of domains) doc.cookie = `${name}=; max-age=0; path=/${domain ? `; domain=${domain}` : ''}`;
  }
}
