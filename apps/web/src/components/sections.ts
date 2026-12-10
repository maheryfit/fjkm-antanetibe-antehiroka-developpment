// Importé aussi par les pages d'erreur (navigateur) : jamais le point d'entrée complet des contrats.
import { PUBLIC_PATHS } from '@fjkm/contracts/paths';

/** Rubriques du site, dans l'ordre d'affichage ; la clé est celle de `landing.nav.*`. */
export const SECTIONS = [
  { key: 'antanetibe', path: '/#tanana' },
  { key: 'fiangonana', path: PUBLIC_PATHS.timelines.building },
  { key: 'fiainana', path: PUBLIC_PATHS.timelines['town-church'] },
  { key: 'olona', path: PUBLIC_PATHS.persons },
  { key: 'mpitandrina', path: PUBLIC_PATHS.pastors },
  { key: 'sampana', path: PUBLIC_PATHS.departments },
  { key: 'jobily', path: PUBLIC_PATHS.jubilees },
  { key: 'toerana', path: PUBLIC_PATHS.place },
] as const;
