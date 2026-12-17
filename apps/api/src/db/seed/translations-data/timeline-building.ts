import type { TranslationSet } from './types.js';

// Données d'amorçage d'une base vide (npm run db:seed) : une fois chargées, la base fait foi. Corriger ou ajouter une fiche se fait
// dans le back office (écran « Traductions »), pas ici ; ce fichier n'est lu ni par l'API ni par le back office.
/**
 * Frise « Ny fiangonana (fanorenana) » (clé : `building#rang`, dans l'ordre de la source).
 * Les termes de construction dont le sens n'est pas certain gardent le mot malgache entre parenthèses.
 */
export const BUILDING: TranslationSet = {
  'building#0': {
    fr: {
      label: '1865',
      body: 'Les chrétiens d’Antehiroka se réunirent pour prier ensemble à Andranoro. Les fidèles d’Antanetibe s’y rendirent eux aussi.',
    },
    en: {
      label: '1865',
      body: 'The Christians of Antehiroka gathered to worship together at Andranoro. The worshippers of Antanetibe went there too.',
    },
  },
  'building#1': {
    fr: {
      label: '1869',
      body: 'Une église fut construite à Ambohidroa Antehiroka, puis une autre à Ambatolampy Antehiroka.',
    },
    en: {
      label: '1869',
      body: 'A church was built at Ambohidroa Antehiroka, then another at Ambatolampy Antehiroka.',
    },
  },
  'building#2': {
    fr: {
      label: '1873',
      body: 'Les chrétiens d’Antanetibe bâtirent leur église au centre du village. Le bâtiment était fait de planches de zozoro (cypéracées) renforcées, avec un toit de chaume (« herana »). On s’asseyait sur des nattes tressées (« tsihy rindra »), il n’y avait pas encore de bancs. Il resta en zozoro pendant environ 30 ans : les planches ne duraient pas et étaient remplacées tous les 3 ou 4 ans. La chaire et l’autel étaient en terre (« tovompeta »).',
    },
    en: {
      label: '1873',
      body: 'The Christians of Antanetibe built their church in the middle of the village. The building was made of reinforced zozoro (sedge) planks with a thatched roof (“herana”). People sat on woven mats (“tsihy rindra”), as there were no benches yet. It remained zozoro for about 30 years: the planks did not last, and were replaced every 3 or 4 years. The pulpit and the altar were made of earth (“tovompeta”).',
    },
  },
  'building#3': {
    fr: { label: '1900', body: 'Les planches de zozoro furent remplacées par du bois rond (« bois rond »).' },
    en: { label: '1900', body: 'The zozoro planks were replaced with round timber (“bois rond”).' },
  },
  'building#4': {
    fr: {
      label: '1920',
      body: 'Rakotomanga I donna le terrain pour bâtir l’église, et c’est là que se trouve l’église actuelle. Un document relatif à ce don du terrain figure dans les registres, et il fut pendant de nombreuses années le secrétaire de l’église. Dimensions : 15 m de long × 7 m de large ; murs en terre (« tovompeta ») et en briques de terre ; bancs n° 2, de 2 m chacun.',
    },
    en: {
      label: '1920',
      body: 'Rakotomanga I gave the land on which to build the church, and the present church stands there. A document concerning this gift of land is kept in the records, and he was the church secretary for many years. Dimensions: 15 m long × 7 m wide; walls of earth (“tovompeta”) and earth bricks; No. 2 benches, 2 m each.',
    },
  },
  'building#5': {
    fr: {
      label: '1930',
      body: 'À l’origine, l’église avait un toit de chaume (« bozaka ») ; lorsque l’église catholique d’Imerinafovoany fut transformée en école, l’église d’Antanetibe acheta sa toiture en tuiles. La chaire et l’autel furent aussi achetés par Antanetibe à ceux d’Ambodimita, qui renouvelaient les leurs. Il fut décidé d’acheter un « harmonium » chez Rajaofetra (Isoraka) comme instrument de musique pour le culte : de nombreux jeunes se relayèrent pour le porter jusqu’à Antanetibe ; il s’y trouve encore, mais demande des réparations. La London Missionary Society (LMS) prenait soin de l’église. En difficulté financière, celle-ci fut appelée « Tsy mahavelon-tena » (qui ne peut subvenir à ses besoins).',
    },
    en: {
      label: '1930',
      body: 'The church originally had a grass-thatched roof (“bozaka”); when the Catholic church of Imerinafovoany was turned into a school, the Antanetibe church bought its tile roof. The pulpit and the altar were also bought by Antanetibe from the people of Ambodimita, who were renewing theirs. It was decided to buy a “harmonium” from Rajaofetra (Isoraka) as a musical instrument for worship: many young men took turns carrying it to Antanetibe; it is still there, but needs repair. The London Missionary Society (LMS) took care of the church. Being in financial difficulty, it was called “Tsy mahavelon-tena” (not self-supporting).',
    },
  },
  'building#6': {
    fr: {
      label: '1935',
      body: 'Le petit bâtiment d’église en terre (« tovom-peta ») se lézarda, et le missionnaire dit : « Mieux vaut fermer cette église, de peur qu’elle ne blesse quelqu’un ! Emmenez les gens à Ambohibao ou à Ambohinambo ! » Les anciens répondirent : « Il n’y aura pas de fermeture de l’église d’Antanetibe tant que Dieu voudra qu’elle subsiste. » Elle resta ouverte.',
    },
    en: {
      label: '1935',
      body: 'The small mud-brick (“tovom-peta”) church building cracked, and the missionary said: “It is better to close this church, lest it hurt someone! Take the people to Ambohibao or Ambohinambo!” The elders replied: “There will be no closing of the Antanetibe church as long as it is God’s will that it stand.” It was left open.',
    },
  },
  'building#7': {
    fr: {
      label: '1949',
      body: 'Le pasteur RAZAFINDRAKOTO Alphonse prit soin d’Antanetibe à partir de 1949 et la dirigea pendant 38 ans.',
    },
    en: {
      label: '1949',
      body: 'Pastor RAZAFINDRAKOTO Alphonse took care of Antanetibe from 1949 and led it for 38 years.',
    },
  },
  'building#8': {
    fr: {
      label: '1956',
      body: 'Les « émetteurs » de Radio Antananarivo et de la Poste furent déplacés à Antanetibe. Des employés venus avec leurs familles vinrent grossir le nombre des fidèles : le petit bâtiment ne suffisait plus.',
    },
    en: {
      label: '1956',
      body: 'The “emetteurs” (transmitters) of Radio Antananarivo and the Post Office were moved to Antanetibe. Employees with their families increased the number of worshippers: the small building was no longer big enough.',
    },
  },
  'building#9': {
    fr: {
      label: '1957',
      body: 'Il fut décidé de construire un grand bâtiment : 20 m de long, 12 m de large. L’ancien Rakotomanga, maçon expérimenté, en assura la construction.',
    },
    en: {
      label: '1957',
      body: 'It was decided to build a large building: 20 m long, 12 m wide. The elder Rakotomanga, an experienced mason, carried out the construction.',
    },
  },
  'building#10': {
    fr: {
      label: '1960',
      body: 'La couverture du bâtiment fut terminée. On réalisa les enduits (« fandalorana ») et le « dallage », et la structure permettant d’ériger le clocher, où placer la cloche, fut mise en place.',
    },
    en: {
      label: '1960',
      body: 'The roofing of the building was completed. The plastering (“fandalorana”) and the “dallage” (paving) were done, and the framework for raising the tower, where the bell would be placed, was set up.',
    },
  },
  'building#11': {
    fr: {
      label: '1962',
      body: 'Le clocher fut dressé. À la base de son sommet (« fandribaratra »), on plaça une colombe portant une feuille d’olivier (Gn 8:11). Le travail s’interrompit brièvement une fois arrivé là, puis reprit avec une force nouvelle reçue du Seigneur. Des spécialistes de la construction de clochers firent la toiture (Rabary en réalisa la charpente) et l’on posa une « girouette » portant les lettres « J.K » en fer épais.',
    },
    en: {
      label: '1962',
      body: 'The tower was raised. At the base of its top (“fandribaratra”), a dove carrying an olive leaf was set (Gen 8:11). The work paused briefly when it reached that point, then took on new strength from the Lord to continue. Specialists in tower building did the roofing (Rabary built the framework of the tower roof), and a “girouette” (weathervane) bearing the letters “J.K” in thick iron was fitted.',
    },
  },
  'building#12': {
    fr: {
      label: '1970',
      body: 'Les améliorations de l’intérieur et de l’extérieur de l’église se poursuivirent : plafond (« valitafo »), peinture, bancs supplémentaires, et autel et chaire copiés sur ceux de l’église d’Ankadifotsy.',
    },
    en: {
      label: '1970',
      body: 'Improvements to the inside and outside of the church continued: ceiling (“valitafo”), paint, additional benches, and an altar and pulpit copied from those of the Ankadifotsy church.',
    },
  },
  'building#13': {
    fr: {
      label: '1973',
      body: 'Célébration du « Jubilé des 100 ans », dirigée par le pasteur RAZAFINDRAKOTO Alphonse.',
    },
    en: {
      label: '1973',
      body: 'Celebration of the “100-year Jubilee”, led by Pastor RAZAFINDRAKOTO Alphonse.',
    },
  },
  'building#14': {
    fr: {
      label: '1987',
      body: 'Le pasteur RAJOMALAHY Joseph fut affecté ici par le Synode régional (SP). Il transforma la chaire en deux éléments, avec des arcades et une croix éclairée de l’intérieur.',
    },
    en: {
      label: '1987',
      body: 'Pastor RAJOMALAHY Joseph was posted here by the Regional Synod (SP). He changed the pulpit into two parts, with arcades and a cross lit from within.',
    },
  },
  'building#15': {
    fr: {
      label: '1990',
      body: 'Le Synode régional nomma RASOLOMANANA Jafetra Tiana Andrianavalona pasteur d’Antanetibe. En 1993, l’église célébra ses 120 ans.',
    },
    en: {
      label: '1990',
      body: 'The Regional Synod appointed RASOLOMANANA Jafetra Tiana Andrianavalona as pastor of Antanetibe. In 1993 the church celebrated its 120th anniversary.',
    },
  },
  'building#16': {
    fr: {
      label: '2000',
      body: 'L’église prit le nom « Antanetibe Fitiavana ». Le clocher fut démonté et la longueur de l’église augmenta d’environ 8,5 m : 30 m × 12 m. Elle fut inaugurée le 10 juin 2000.',
    },
    en: {
      label: '2000',
      body: 'The church took the name “Antanetibe Fitiavana”. The tower was taken down and the length of the church increased by about 8.5 m: 30 m × 12 m. It was dedicated on 10 June 2000.',
    },
  },
  'building#17': {
    fr: {
      label: '2008–2009',
      body: 'Célébration des 135 ans : salle de réflexion (« trano fisainana »), sanitaires (« trano fivoahana »), chaire et autel, clocher, local du sacristain, et amélioration du presbytère R+2. Inauguration le 27 décembre 2009.',
    },
    en: {
      label: '2008–2009',
      body: 'Celebration of the 135th anniversary: a reflection room (“trano fisainana”), toilets (“trano fivoahana”), pulpit and altar, tower, the sacristan’s room, and improvement of the R+2 parsonage. Dedicated on 27 December 2009.',
    },
  },
  'building#18': {
    fr: {
      label: '2013',
      body: 'Jubilé des 140 ans. Le terrain au nord de l’église fut emprunté pour en faire un parking. Les fonds collectés dépassèrent le prix du terrain : on en fit donc un bâtiment d’extension (R+1). Chacun apporta sa part : 5 000 Ar, 20 000, 100 000, 200 000 ou 1 000 000 Ar, au moyen de cartes en forme de brique. « 20 – 17 » : gloire rendue à Dieu pour les 20 ans de ministère pastoral et les 17 années de service au Seigneur partagées entre le FJKM Antanetibe et le pasteur RANDRIANOELINA Hanitra et sa famille.',
    },
    en: {
      label: '2013',
      body: 'Jubilee of 140 years. The land north of the church was borrowed to make a car park. The money collected exceeded the price of the land, so an extension building (R+1) was made. Everyone brought their share: 5,000 Ar, 20,000, 100,000, 200,000 or 1,000,000 Ar, using brick-shaped cards. “20 – 17”: glory given to God for the 20 years of pastoral ministry and the 17 years of service to the Lord shared between FJKM Antanetibe and Pastor RANDRIANOELINA Hanitra and family.',
    },
  },
  'building#19': {
    fr: {
      label: '2017',
      body: 'Août : le Bureau du Synode régional nomma le pasteur RABEARIVELO Lanto « délégué ». Novembre : le pasteur RAZAFIARIZAKA Roland fut installé ; plus tard, 97 % des votes par pierres confirmèrent la communion de l’église avec lui.',
    },
    en: {
      label: '2017',
      body: 'August: the Regional Synod Office appointed Pastor RABEARIVELO Lanto as “delegate”. November: Pastor RAZAFIARIZAKA Roland was installed; later, 97% of the votes by stones confirmed the church’s fellowship with him.',
    },
  },
  'building#20': {
    fr: { label: '2020', body: 'En 2020, les activités furent interrompues à cause du COVID-19.' },
    en: { label: '2020', body: 'In 2020 activities were interrupted because of COVID-19.' },
  },
  'building#21': {
    fr: {
      label: '2023',
      body: 'Le FJKM Antanetibe Fitiavana a atteint 150 ans. Le vaste bâtiment commémoratif des 150 ans est achevé, et l’année de célébration s’est terminée le 17 décembre 2023.',
    },
    en: {
      label: '2023',
      body: 'FJKM Antanetibe Fitiavana has reached 150 years. The spacious commemorative building of the 150th anniversary is complete, and the year of celebration ended on 17 December 2023.',
    },
  },
};
