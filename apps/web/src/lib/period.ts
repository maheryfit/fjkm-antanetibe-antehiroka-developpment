import { DISPLAY_TIMEZONE } from '../config/display';

const PERIOD = /^(\d{4})(\s*[–-]\s*)\d{4}$/;

/** Année en cours dans le fuseau d'affichage (PRD §7) : le 31 décembre au soir à Paris, il est déjà le 1er janvier à Antananarivo. */
export const currentYear = (now: Date): number => Number(new Intl.DateTimeFormat('en-CA', { year: 'numeric', timeZone: DISPLAY_TIMEZONE }).format(now));

/**
 * Période du site (`1873–2023`) : sa fin est l'année en cours, calculée à l'affichage et non lue en base, où elle resterait
 * celle du jour où le texte a été saisi. Un texte qui n'est pas une période « AAAA–AAAA » est rendu tel quel.
 */
export function untilNow(period: string, now: Date): string {
  const found = PERIOD.exec(period.trim());
  return found ? `${found[1]}${found[2]}${currentYear(now)}` : period;
}
