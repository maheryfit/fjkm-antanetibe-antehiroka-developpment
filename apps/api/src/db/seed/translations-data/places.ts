import type { TranslationSet } from './types.js';

// Données d'amorçage d'une base vide (npm run db:seed) : une fois chargées, la base fait foi. Corriger ou ajouter une fiche se fait
// dans le back office (écran « Traductions »), pas ici ; ce fichier n'est lu ni par l'API ni par le back office.
/** Lieux (clé : nom malgache de la fiche). Les noms propres restent identiques. */
export const PLACES: TranslationSet = {
  'FJKM Antanetibe Fitiavana': {
    fr: {
      name: 'FJKM Antanetibe Fitiavana',
      address: 'Antanetibe, commune d’Antehiroka, district d’Ambohidratrimo, région Analamanga, Madagascar',
      hours: 'Dimanche 08:00 · Jeudi 18:00',
      notes:
        'Le FJKM Antanetibe Fitiavana se trouve à Antanetibe, dans la commune d’Antehiroka, entre Antananarivo et Ivato. Ivato : environ 4 km, vers le nord. Antananarivo : environ 10 km, vers le sud-est.',
    },
    en: {
      name: 'FJKM Antanetibe Fitiavana',
      address: 'Antanetibe, Antehiroka commune, Ambohidratrimo district, Analamanga region, Madagascar',
      hours: 'Sunday 08:00 · Thursday 18:00',
      notes:
        'FJKM Antanetibe Fitiavana is in Antanetibe, in the Antehiroka commune, between Antananarivo and Ivato. Ivato: about 4 km, to the north. Antananarivo: about 10 km, to the south-east.',
    },
  },
  'Fiantsonana fiara': {
    fr: { name: 'Parking', address: 'À proximité de l’église' },
    en: { name: 'Car park', address: 'Next to the church' },
  },
};
