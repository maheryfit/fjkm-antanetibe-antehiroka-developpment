/**
 * Faits de calendrier et d'unités, nommés une fois pour tout le dépôt : aucun `86400` ni `12` écrit en clair ailleurs.
 * Module sans dépendance (importable par la landing sans embarquer `zod`).
 */
export const MS_PER_SECOND = 1000;
export const SECONDS_PER_DAY = 86_400;
export const SECONDS_PER_HOUR = 3600;
export const MS_PER_HOUR = SECONDS_PER_HOUR * MS_PER_SECOND;
export const MS_PER_DAY = SECONDS_PER_DAY * MS_PER_SECOND;
export const MONTHS_PER_YEAR = 12;
export const DAYS_PER_WEEK = 7;
export const PERCENT = 100;
