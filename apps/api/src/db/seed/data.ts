/** Données de référence (DATABASE.md §8), reprises des documents et des prototypes. */

export const LANGUAGES = [
  { code: 'mg', nameNative: 'Malagasy', nameEn: 'Malagasy' },
  { code: 'fr', nameNative: 'Français', nameEn: 'French' },
  { code: 'en', nameNative: 'English', nameEn: 'English' },
];

export const TIMELINES = [
  {
    key: 'town-church',
    title: 'Ny fiainan’ny tanàna sy ny fiangonana',
    module: 'fiainana',
    layout: 'list' as const,
    categoryLabel: 'Sokajy',
    categories: [
      ['tanana', 'Tànana'],
      ['finoana', 'Finoana'],
      ['mpitandrina', 'Mpitandrina'],
      ['fiainam-piangonana', 'Fiainam-piangonana'],
    ],
  },
  {
    key: 'building',
    title: 'Ny fiangonana (fanorenana)',
    module: 'fiangonana',
    layout: 'stage' as const,
    categoryLabel: 'Dingana',
    categories: [
      ['s0', 'Trano zozoro'],
      ['s1', '15 m × 7 m'],
      ['s2', '20 m × 12 m'],
      ['s3', 'Tilikambo sy lakolosy'],
      ['s4', '30 m × 12 m'],
      ['s5', 'Rihana R+3'],
    ],
  },
];

export const PERSON_GROUPS = [
  ['mpitantara', 'Ireo Raiamandreny namela tantara sy ny mpanoratra'],
  ['komity', 'Filohan’ny komity fankalazana'],
  ['kristiana-tovolahy', 'Ny “Kristiana Tovolahy”, 1957'],
  ['mpiasa', 'Ireo nanao ny asa fanorenana sy ny fanitarana'],
  ['mpitandrina-hafa', 'Mpitandrina sy iraka hafa'],
] as const;

/** Glossaire de départ, à valider par le relecteur. Sans équivalents : ne pas traduire. */
export const GLOSSARY: readonly { term: string; translations?: Record<string, string> }[] = [
  { term: 'FJKM' },
  { term: 'Antanetibe Fitiavana' },
  { term: 'Antehiroka' },
  { term: 'mpitandrina', translations: { fr: 'pasteur', en: 'pastor' } },
  { term: 'sampana', translations: { fr: 'département', en: 'department' } },
  { term: 'jobily', translations: { fr: 'jubilé', en: 'jubilee' } },
  { term: 'fiangonana', translations: { fr: 'église', en: 'church' } },
];

export const MONITOR_CHECKS = [
  { key: 'web', name: 'Pejy fandraisana', kind: 'http' as const },
  { key: 'api', name: 'API', kind: 'http' as const },
  { key: 'cdn', name: 'Sary (CDN)', kind: 'http' as const },
  { key: 'dns', name: 'DNS', kind: 'dns' as const },
];
