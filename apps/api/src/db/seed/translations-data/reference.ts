import type { TranslationSet } from './types.js';

// Données d'amorçage d'une base vide (npm run db:seed) : une fois chargées, la base fait foi. Corriger ou ajouter une fiche se fait
// dans le back office (écran « Traductions »), pas ici ; ce fichier n'est lu ni par l'API ni par le back office.
/** Groupes de personnes (clé : slug). */
export const PERSON_GROUPS: TranslationSet = {
  mpitantara: {
    fr: { title: 'Les anciens qui nous ont transmis l’histoire, et l’auteur' },
    en: { title: 'The elders who handed down the history, and the author' },
  },
  komity: {
    fr: { title: 'Présidents des comités de célébration' },
    en: { title: 'Chairs of the celebration committees' },
  },
  'kristiana-tovolahy': {
    fr: { title: 'La « Kristiana Tovolahy » (jeunesse chrétienne), 1957' },
    en: { title: 'The “Kristiana Tovolahy” (Christian Youth), 1957' },
  },
  mpiasa: {
    fr: { title: 'Ceux qui ont réalisé les travaux de construction et d’agrandissement' },
    en: { title: 'Those who carried out the construction and extension work' },
  },
  'mpitandrina-hafa': {
    fr: { title: 'Pasteurs et autres envoyés' },
    en: { title: 'Pastors and other envoys' },
  },
};

/** Frises (clé : clé de la frise). */
export const TIMELINES: TranslationSet = {
  'town-church': {
    fr: { title: 'La vie de la ville et de l’église', categoryLabel: 'Catégorie' },
    en: { title: 'Life of the town and the church', categoryLabel: 'Category' },
  },
  building: {
    fr: { title: 'L’église (construction)', categoryLabel: 'Étape' },
    en: { title: 'The church (building)', categoryLabel: 'Stage' },
  },
};

/** Catégories de frise (clé : `frise/slug`). Les dimensions (« 15 m × 7 m ») sont identiques dans toutes les langues. */
export const TIMELINE_CATEGORIES: TranslationSet = {
  'town-church/tanana': { fr: { label: 'Ville' }, en: { label: 'Town' } },
  'town-church/finoana': { fr: { label: 'Foi' }, en: { label: 'Faith' } },
  'town-church/mpitandrina': { fr: { label: 'Pasteurs' }, en: { label: 'Pastors' } },
  'town-church/fiainam-piangonana': { fr: { label: 'Vie de l’église' }, en: { label: 'Church life' } },
  'building/s0': { fr: { label: 'Case en zozoro (roseaux)' }, en: { label: 'Reed hut (zozoro)' } },
  'building/s1': { fr: { label: '15 m × 7 m' }, en: { label: '15 m × 7 m' } },
  'building/s2': { fr: { label: '20 m × 12 m' }, en: { label: '20 m × 12 m' } },
  'building/s3': { fr: { label: 'Clocher et cloche' }, en: { label: 'Tower and bell' } },
  'building/s4': { fr: { label: '30 m × 12 m' }, en: { label: '30 m × 12 m' } },
  'building/s5': { fr: { label: 'Étage R+3' }, en: { label: 'Ground floor + 3 (R+3)' } },
};
