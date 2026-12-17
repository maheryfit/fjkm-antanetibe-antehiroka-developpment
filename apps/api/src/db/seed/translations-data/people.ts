import type { TranslationSet } from './types.js';

// Données d'amorçage d'une base vide (npm run db:seed) : une fois chargées, la base fait foi. Corriger ou ajouter une fiche se fait
// dans le back office (écran « Traductions »), pas ici ; ce fichier n'est lu ni par l'API ni par le back office.
/**
 * Personnes (clé : slug). Seuls le rôle et la note se traduisent ; le nom et les années restent ceux de la source.
 * « Dadabe » et « Mama » sont des titres de respect pour un aîné et une aînée : ils sont gardés et expliqués.
 */
export const PEOPLE: TranslationSet = {
  'rakotomanga-i-1886-1964': {
    fr: {
      roleLabel: 'Dadabe (aîné) · secrétaire de l’église pendant de nombreuses années · maçon',
      note: '1920 : il a donné le terrain sur lequel l’église actuelle a été construite. 1957 : il a assuré la maçonnerie du grand bâtiment. Il est décédé en 1964.',
    },
    en: {
      roleLabel: 'Dadabe (elder) · church secretary for many years · mason',
      note: '1920: he gave the land on which the present church was built. 1957: he did the masonry of the large building. He passed away in 1964.',
    },
  },
  'ratovelo-1879-1975': {
    fr: { roleLabel: 'Dadabe (aîné) · ancien qui a transmis l’histoire' },
    en: { roleLabel: 'Dadabe (elder) · elder who handed down the history' },
  },
  'razanajandry-victoire-1922-2000': {
    fr: { roleLabel: 'Mama (aînée) · ancienne qui a transmis l’histoire' },
    en: { roleLabel: 'Mama (elder) · elder who handed down the history' },
  },
  'razafindrakoto-jean-robert-taonjobily-faha-150-2023': {
    fr: { roleLabel: 'Auteur de l’histoire de l’église' },
    en: { roleLabel: 'Author of the church’s history' },
  },
  'atoa-rakotoarison-hiaja-faha-130-taona': {
    fr: { roleLabel: 'Président du comité de célébration' },
    en: { roleLabel: 'Chair of the celebration committee' },
  },
  'atoa-randriamanantena-rodolph-faha-135-taona-2008': {
    fr: { roleLabel: 'Président du comité de célébration' },
    en: { roleLabel: 'Chair of the celebration committee' },
  },
  'atoa-ratefinjanahary-elie-faha-140-taona-2013': {
    fr: { roleLabel: 'Président du comité de célébration' },
    en: { roleLabel: 'Chair of the celebration committee' },
  },
  'atoa-andriamiandra-miadanarivo-2013': {
    fr: {
      roleLabel:
        'Président du comité « 20 – 17 » : 20e anniversaire de son ministère de pasteur et 17 ans de service partagé avec le pasteur Hanitra',
    },
    en: {
      roleLabel:
        'Chair of the “20 – 17” committee: 20th anniversary of his pastoral ministry and 17 years of serving together with Pastor Hanitra',
    },
  },
  'atoa-rajerison-liva-2023': {
    fr: { roleLabel: 'Président du comité de célébration, jubilé d’or des 150 ans' },
    en: { roleLabel: 'Chair of the celebration committee, golden jubilee (150 years)' },
  },
  'rakotonantoanina-1957': { fr: { roleLabel: 'Président' }, en: { roleLabel: 'Chair' } },
  'razafinarivo-1957': { fr: { roleLabel: 'Vice-président' }, en: { roleLabel: 'Vice-chair' } },
  'razafindrakoto-1957': { fr: { roleLabel: 'Secrétaire' }, en: { roleLabel: 'Secretary' } },
  'rasoamanana-1957': { fr: { roleLabel: 'Trésorier' }, en: { roleLabel: 'Treasurer' } },
  'rabary-1962': {
    fr: { roleLabel: 'A réalisé la toiture du clocher' },
    en: { roleLabel: 'Built the roof of the tower' },
  },
  'aviazy-justin-2000': {
    fr: {
      roleLabel: 'Membre de l’assemblée · a proposé d’agrandir l’église (8,50 m de plus en longueur)',
    },
    en: {
      roleLabel: 'Member of the congregation · proposed extending the church (8.50 m longer)',
    },
  },
  'mr-lalason-2000': {
    fr: {
      roleLabel: 'Membre de l’assemblée · appelé par Aviazy Justin, avec l’auteur, pour entendre la proposition',
    },
    en: {
      roleLabel: 'Member of the congregation · called by Aviazy Justin, together with the author, to hear the proposal',
    },
  },
  'randriamparany-louis-2000': {
    fr: { roleLabel: 'A assuré les travaux d’agrandissement de l’église à 30 m × 12 m' },
    en: { roleLabel: 'Oversaw the work extending the church to 30 m × 12 m' },
  },
  'ramalanjaona-solofo-2000': {
    fr: { roleLabel: 'A assuré les travaux de l’étage en béton' },
    en: { roleLabel: 'Oversaw the work on the concrete floor' },
  },
  'razafindratsimba-adrien-2008-2009': {
    fr: { roleLabel: 'Entreprise Dr RADO · a réalisé les travaux pour la célébration des 135 ans' },
    en: { roleLabel: 'Entreprise Dr RADO · carried out the works for the 135th anniversary celebration' },
  },
  'mr-andrianarimino-selisoa-spendler-2013': {
    fr: {
      roleLabel:
        'Constructeur de la charpente à fermes métalliques du toit « galvabac » (entreprise « Espace Metallique », créée par des frères de l’assemblée)',
    },
    en: {
      roleLabel:
        'Builder of the metal-truss framework of the “galvabac” roof (the company “Espace Metallique”, set up by brothers from the congregation)',
    },
  },
  'ratovonirina-martin-mianadahy-2013': {
    fr: {
      roleLabel:
        'Représentant des propriétaires du terrain (descendants de M. RAZAFINDRABE Justin) · a prêté le terrain pour le parking',
    },
    en: {
      roleLabel:
        'Representative of the landowners (descendants of Mr RAZAFINDRABE Justin) · lent the land for the car park',
    },
  },
  'pst-razafimanantsoa-edmond-1995': {
    fr: { roleLabel: 'Enseignant au Collège théologique · affecté ici pendant 9 mois' },
    en: { roleLabel: 'Teacher at the Theological College · assigned here for 9 months' },
  },
  'pst-vavimaro-arlette-1995': {
    fr: { roleLabel: 'Épouse d’Edmond · gestionnaire au collège' },
    en: { roleLabel: 'Edmond’s wife · manager at the college' },
  },
  'mpitandrina-rabearivelo-lanto-aogositra-2017': {
    fr: { roleLabel: '« Délégué » nommé par le Bureau du Synode régional' },
    en: { roleLabel: '“Delegate” appointed by the Regional Synod Office' },
  },
  'georges-rakotondrahasy-2016': {
    fr: { roleLabel: 'Catéchiste · a fondé le FMK (18 septembre 2016)' },
    en: { roleLabel: 'Catechist · founded the FMK (18 September 2016)' },
  },
  'ernest-razafindratsimba-2016': {
    fr: { roleLabel: 'Catéchiste · a fondé le FMK (18 septembre 2016)' },
    en: { roleLabel: 'Catechist · founded the FMK (18 September 2016)' },
  },
};
