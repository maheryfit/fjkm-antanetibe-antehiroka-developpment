import type { TranslationSet } from './types.js';

// Données d'amorçage d'une base vide (npm run db:seed) : une fois chargées, la base fait foi. Corriger ou ajouter une fiche se fait
// dans le back office (écran « Traductions »), pas ici ; ce fichier n'est lu ni par l'API ni par le back office.
/**
 * Frise « Ny fiainan’ny tanàna sy ny fiangonana » (clé : `town-church#rang`, dans l'ordre de la source).
 * Les termes malgaches dont le sens n'est pas certain restent entre guillemets : le relecteur tranche.
 */
export const TOWN_CHURCH: TranslationSet = {
  'town-church#0': {
    fr: {
      label: 'Règne d’Andrianampoinimerina',
      body: 'Les habitants d’Antanetibe vivaient dans un village au nord d’Ivato. Un désaccord entraîna une guerre avec le village voisin. Le roi fit procéder à un « filokana », et le village où habitaient les gens d’ici fut déplacé : « Cherchez une colline spacieuse. » Le village devint alors Antanetibe.',
    },
    en: {
      label: 'Reign of Andrianampoinimerina',
      body: 'The people of Antanetibe lived in a village north of Ivato. A disagreement led to war with the neighbouring village. The king ordered a “filokana”, and the village where the people here lived was relocated: “Look for a wide hill.” That village then became Antanetibe.',
    },
  },
  'town-church#1': {
    fr: {
      label: '1790–1800',
      body: 'Les habitants arrivèrent ici : environ 80 hommes, avec leurs épouses et leurs enfants. Ils bâtirent le village et creusèrent, pour se protéger, un fossé d’environ 2 m de profondeur. Les maisons extérieures étaient entourées d’enceintes en terre (« tovom-peta ») : il y avait 10 enceintes, la plus grande étant le « Tamboho be » (la grande enceinte). En 2023, la cinquième ou la sixième génération était atteinte. Entre 1950 et 1970, les habitants retrouvaient encore une grande partie de ce fossé ; il se trouve à environ 1 m du coin nord-ouest de l’église actuelle.',
    },
    en: {
      label: '1790–1800',
      body: 'The inhabitants arrived here: about 80 men, with their wives and children. They built the village and dug a moat about 2 m deep for protection. The outer houses were surrounded by walls of packed earth (“tovom-peta”): there were 10 such walls, the largest being the “Tamboho be” (the great wall). By 2023 the fifth or sixth generation had been reached. Between 1950 and 1970 the inhabitants still found a large part of that moat; it lies about 1 m from the north-west corner of the present church.',
    },
  },
  'town-church#2': {
    fr: {
      label: 'Avant le christianisme',
      body: 'Les habitants d’Antanetibe vivaient dans le culte des idoles (« sampy ») et des ancêtres, pour se protéger et comme arme dans les rivalités de la société. Même après l’arrivée du christianisme, beaucoup partageaient leur foi entre deux croyances, et l’on enveloppait les ancêtres dans le linceul (« lamba ») selon un rite « chrétien ».',
    },
    en: {
      label: 'Before Christianity',
      body: 'People here in Antanetibe lived by idol worship (“sampy”) and ancestor worship, for protection and as a weapon in the rivalries of society. Even after Christianity had arrived, many held to two beliefs at once, and ancestors were wrapped in the burial cloth (“lamba”) in the “Christian” manner.',
    },
  },
  'town-church#3': {
    fr: {
      label: '1829',
      body: 'Cela arriva sous le règne de Ranavalona II. La religion chrétienne fut libérée. Le peuple fut emporté par la construction d’églises : c’était l’édifice qui s’élevait qui le charmait, plus que la foi. Cela atteignit « Rebikondry », car construire une église était interprété comme une marque d’obéissance à la reine.',
    },
    en: {
      label: '1829',
      body: 'This happened under the reign of Ranavalona II. The Christian religion was freed. The people were swept up in building churches: it was the rising of the church building that delighted them, more than faith. It reached “Rebikondry”, because building a church was taken as obedience to the queen.',
    },
  },
  'town-church#4': {
    fr: {
      label: '1865',
      body: 'Les chrétiens d’Antehiroka se réunirent pour prier ensemble à Andranoro. Les fidèles d’Antanetibe s’y rendirent eux aussi.',
    },
    en: {
      label: '1865',
      body: 'The Christians of Antehiroka gathered to worship together at Andranoro. The worshippers of Antanetibe went there too.',
    },
  },
  'town-church#5': {
    fr: { label: '1869', body: 'Des églises furent construites à Ambohidroa Antehiroka et à Ambatolampy Antehiroka.' },
    en: { label: '1869', body: 'Churches were built at Ambohidroa Antehiroka and at Ambatolampy Antehiroka.' },
  },
  'town-church#6': {
    fr: {
      label: '1873',
      body: 'Des églises furent aussi construites à Ambohijanahary, Ankadindravola, Ambohinambo, Ivato et Ambohibao. Les chrétiens d’Antanetibe bâtirent leur église au centre du village.',
    },
    en: {
      label: '1873',
      body: 'Churches were also built at Ambohijanahary, Ankadindravola, Ambohinambo, Ivato and Ambohibao. The Christians of Antanetibe built their church in the middle of the village.',
    },
  },
  'town-church#7': {
    fr: {
      label: '1930',
      body: 'La London Missionary Society (LMS) prenait soin de l’église, au sein du District d’Amparibe (des documents la mentionnent aussi dans le District d’Ambohidratrimo). L’église était en difficulté financière et fut appelée « Tsy mahavelon-tena » (qui ne peut subvenir à ses besoins). Il fut décidé d’acheter un « harmonium » à Isoraka, et de nombreux jeunes se relayèrent pour le porter jusqu’à Antanetibe. Les chrétiens d’ici venaient d’Antanetibe, de Maibahoaka, d’Ambohitravao–Imerinafovoany, de Mandrosoa et de quelques familles d’Ambohibao.',
    },
    en: {
      label: '1930',
      body: 'The London Missionary Society (LMS) took care of the church, within the Amparibe District (documents also mention it in the Ambohidratrimo District). The church was in financial difficulty and was called “Tsy mahavelon-tena” (not self-supporting). It was decided to buy a “harmonium” from Isoraka, and many young men took turns carrying it to Antanetibe. The Christians here came from Antanetibe, Maibahoaka, Ambohitravao–Imerinafovoany, Mandrosoa and a few families from Ambohibao.',
    },
  },
  'town-church#8': {
    fr: {
      label: '1935',
      body: 'Le petit bâtiment d’église en terre (« tovom-peta ») se lézarda, et le missionnaire dit : « Mieux vaut fermer cette église, de peur qu’elle ne blesse quelqu’un ! Emmenez les gens à Ambohibao ou à Ambohinambo ! » À cause de son statut « Tsy mahavelon-tena », l’église fut surnommée « Faralahy » (la dernière) au sein du District d’Amparibe. Les anciens répondirent : « Il n’y aura pas de fermeture de l’église d’Antanetibe tant que Dieu voudra qu’elle subsiste. » Elle resta ouverte, et quelques anciens influents assumèrent les diverses charges. Presbytère : une maison simple à étage, mais sans cour ; seul le pasteur RAMAMONJISOA y avait habité.',
    },
    en: {
      label: '1935',
      body: 'The small mud-brick (“tovom-peta”) church building cracked, and the missionary said: “It is better to close this church, lest it hurt someone! Take the people to Ambohibao or Ambohinambo!” Because it was “Tsy mahavelon-tena” (not self-supporting), the church was nicknamed “Faralahy” (the last one) in the Amparibe District. The elders replied: “There will be no closing of the Antanetibe church as long as it is God’s will that it stand.” It was left open, and a few influential elders took on the various duties. Parsonage: a plain house with an upper floor but no courtyard; only Pastor RAMAMONJISOA had ever lived there.',
    },
  },
  'town-church#9': {
    fr: {
      label: '1949',
      body: 'L’ancien Rakotomanga rencontra à la campagne un jeune homme récemment arrivé. Le pasteur RAZAFINDRAKOTO Alphonse prit soin d’Antanetibe à partir de 1949. Auparavant, il avait travaillé et enseigné à Antanetibe Anativolo (Ambatomanoina), et achevé ses études de pasteur à Ambohidratrimo. C’est l’ancien Rakotomanga qui le proposa au district, car il aimait l’agriculture et pouvait ainsi compléter, pour sa subsistance, ce que l’église ne parvenait pas à assurer.',
    },
    en: {
      label: '1949',
      body: 'The elder Rakotomanga met a newly arrived young man in the countryside. Pastor RAZAFINDRAKOTO Alphonse took care of Antanetibe from 1949. Before that he had worked and taught at Antanetibe Anativolo (Ambatomanoina), and had completed his studies to become a pastor at Ambohidratrimo. It was the elder Rakotomanga who put him forward to the district, because he loved farming and could therefore make up, for his livelihood, what the church was unable to provide.',
    },
  },
  'town-church#10': {
    fr: {
      label: '1955',
      body: 'L’armée française délimita environ 14 ha. La Poste et les Télécommunications délimitèrent aussi environ 12 ha, l’ASECNA 8 ha et le Cercle sportif club militaire 4 ha.',
    },
    en: {
      label: '1955',
      body: 'The French army marked out about 14 ha. The Post Office and Telecommunications also marked out about 12 ha, ASECNA 8 ha and the Cercle sportif club militaire 4 ha.',
    },
  },
  'town-church#11': {
    fr: {
      label: '1956',
      body: 'Les « émetteurs » de Radio Antananarivo et ceux utilisés par la Poste furent déplacés à Antanetibe. Des employés venus avec leurs familles vinrent grossir le nombre des fidèles d’ici, ce qui donna un élan à la vie de l’église.',
    },
    en: {
      label: '1956',
      body: 'The “emetteurs” (transmitters) of Radio Antananarivo and those used by the Post Office were moved to Antanetibe. Employees with their families increased the number of worshippers here, which gave new momentum to the life of the church.',
    },
  },
  'town-church#12': {
    fr: {
      label: '1963–1964',
      body: 'Les émetteurs de la Radio et de la Poste partirent pour Fenoarivo, et avec eux les employés qui priaient ici : la vie de l’église s’en trouva un peu affaiblie. L’ancien Rakotomanga décéda en 1964.',
    },
    en: {
      label: '1963–1964',
      body: 'The transmitters of the Radio and the Post Office left for Fenoarivo, and with them the employees who worshipped here: the life of the church was somewhat weakened. The elder Rakotomanga passed away in 1964.',
    },
  },
  'town-church#13': {
    fr: {
      label: '1965',
      body: 'Des responsables furent désignés dans chaque village pour l’église et les départements : Antanetibe, Maibahoaka, Mandrosoa, Ambohitravao et Ambohibao. Le presbytère où habitait le pasteur RAMAMONJISOA fut vendu par lui en 1965.',
    },
    en: {
      label: '1965',
      body: 'Leaders were appointed in each village for the church and the departments: Antanetibe, Maibahoaka, Mandrosoa, Ambohitravao and Ambohibao. The parsonage where Pastor RAMAMONJISOA lived was sold by him in 1965.',
    },
  },
  'town-church#14': {
    fr: {
      label: '1973',
      body: 'Célébration du « Jubilé des 100 ans », dirigée par le pasteur RAZAFINDRAKOTO Alphonse. Ce fut la première célébration d’une année jubilaire de l’église ; l’église d’ici était déjà FJKM.',
    },
    en: {
      label: '1973',
      body: 'Celebration of the “100-year Jubilee”, led by Pastor RAZAFINDRAKOTO Alphonse. It was the church’s first jubilee-year celebration; the church here was already FJKM.',
    },
  },
  'town-church#15': {
    fr: {
      label: '1986',
      body: 'Le pasteur RAZAFINDRAKOTO Alphonse (1915 – 1986) décéda. Nous rendons grâce au Seigneur de nous avoir donné son serviteur pendant 38 ans pour conduire l’église d’Antanetibe.',
    },
    en: {
      label: '1986',
      body: 'Pastor RAZAFINDRAKOTO Alphonse (1915 – 1986) passed away. We thank the Lord for giving us his servant for 38 years to lead the church of Antanetibe.',
    },
  },
  'town-church#16': {
    fr: {
      label: '1987–1988',
      body: 'Le pasteur RAJOMALAHY Joseph fut affecté ici par le Synode régional (SP). En 1988, l’église célébra ses 115 ans et fit réaliser une plaque de pierre à la mémoire de Razafindrakoto Alphonse.',
    },
    en: {
      label: '1987–1988',
      body: 'Pastor RAJOMALAHY Joseph was posted here by the Regional Synod (SP). In 1988 the church celebrated its 115th anniversary and had a stone plaque made in memory of Razafindrakoto Alphonse.',
    },
  },
  'town-church#17': {
    fr: {
      label: '1989',
      body: 'Le Synode régional organisa le « vote de confiance » (« latsa-bato », vote par pierres), et l’église et le pasteur échangèrent des bénédictions. Les membres du conseil proposèrent qu’un pasteur vienne du collège théologique.',
    },
    en: {
      label: '1989',
      body: 'The Regional Synod held the “vote of confidence” (“latsa-bato”, a vote by stones), and the church and the pastor exchanged blessings. The council members proposed that a pastor come from the theological college.',
    },
  },
  'town-church#18': {
    fr: {
      label: '1990–1994',
      body: 'Le Synode régional nomma RASOLOMANANA Jafetra Tiana Andrianavalona pasteur d’Antanetibe. C’est ici qu’il fut consacré pasteur, le 1er octobre 1994, et c’est ici aussi que fut béni le foyer du couple. En 1993, l’église célébra ses 120 ans sous sa conduite.',
    },
    en: {
      label: '1990–1994',
      body: 'The Regional Synod appointed RASOLOMANANA Jafetra Tiana Andrianavalona as pastor of Antanetibe. It was here that he was ordained as a pastor, on 1 October 1994, and here too that the couple’s home was blessed. In 1993 the church celebrated its 120th anniversary under his leadership.',
    },
  },
  'town-church#19': {
    fr: {
      label: '1995',
      body: 'L’église traversa une période difficile : elle se divisa à cause d’avis divergents, et le « trouble » dura plusieurs mois. Le Synode régional nomma les pasteurs RAZAFIMANANTSOA Edmond et VAVIMARO Arlette ; le couple travailla ici pendant 9 mois.',
    },
    en: {
      label: '1995',
      body: 'The church went through a difficult period: it was divided by differing opinions, and the “turmoil” lasted many months. The Regional Synod appointed Pastors RAZAFIMANANTSOA Edmond and VAVIMARO Arlette; the couple worked here for 9 months.',
    },
  },
  'town-church#20': {
    fr: {
      label: '1996',
      body: 'Le couple pastoral RANDRIANOELINA Hanitra fut affecté ici par le SPA 10 et régla les difficultés de l’église.',
    },
    en: {
      label: '1996',
      body: 'Pastor RANDRIANOELINA Hanitra and spouse were posted here by SPA 10 and settled the church’s difficulties.',
    },
  },
  'town-church#21': {
    fr: {
      label: '1997',
      body: 'Le nombre de fidèles augmenta : des familles d’employés de la Poste et de Telma s’installèrent dans de nouvelles « cités », et des employés des entreprises voisines choisirent aussi l’église d’Antanetibe.',
    },
    en: {
      label: '1997',
      body: 'The number of worshippers grew: families of Post Office and Telma employees settled in new “cités” (housing estates), and employees of the surrounding companies also chose the Antanetibe church.',
    },
  },
  'town-church#22': {
    fr: { label: '2000', body: 'L’église d’Antanetibe prit le nom « Antanetibe Fitiavana ».' },
    en: { label: '2000', body: 'The Antanetibe church took the name “Antanetibe Fitiavana”.' },
  },
  'town-church#23': {
    fr: {
      label: '2013',
      body: '« 20 – 17 » : gloire rendue à Dieu pour les 20 ans de ministère pastoral et les 17 années de service au Seigneur partagées entre le FJKM Antanetibe et le pasteur RANDRIANOELINA Hanitra et sa famille. Jubilé des 140 ans (1873–2013). L’enseignement et la formation ont leur place à Antanetibe : les pasteurs, les aînés spirituels, les enseignants du Collège théologique d’Ivato, le Bureau du Synode régional et même les responsables du siège (« Foibe ») ont donné ici toutes sortes d’enseignements et de formations, qui sont devenus un appui pour la vie de l’église. Les départements participent aussi à diverses formations et enseignements : « Le peuple qui travaille est le peuple rassasié de la nourriture spirituelle qui lui convient. »',
    },
    en: {
      label: '2013',
      body: '“20 – 17”: glory given to God for the 20 years of pastoral ministry and the 17 years of service to the Lord shared between FJKM Antanetibe and Pastor RANDRIANOELINA Hanitra and family. Jubilee of 140 years (1873–2013). Teaching and training have their place at Antanetibe: the pastors, the spiritual elders, the teachers of the Theological College in Ivato, the Regional Synod Office and even the heads of the national headquarters (“Foibe”) have given all kinds of teaching and training here, which became a support for the life of the church. The departments also take part in various trainings and teachings: “The working people are the people fed with the spiritual food that suits them.”',
    },
  },
  'town-church#24': {
    fr: {
      label: '2017',
      body: 'Août : le Bureau du Synode régional convoqua une assemblée générale extraordinaire des membres du conseil et nomma le pasteur RABEARIVELO Lanto « délégué ». Novembre : le pasteur RAZAFIARIZAKA Roland fut installé ; plus tard, 97 % des votes par pierres confirmèrent la communion de l’église avec lui. Le couple pastoral RANDRIANOELINA Hanitra fut quant à lui muté au FJKM Imeritsiafindra ; aucun problème ne fut relevé entre eux et l’église d’Antanetibe.\nŒuvre d’évangélisation (AFF) : « Madagascar, gerbe d’Évangile » n’est pas seulement une devise mais un ordre du Seigneur : « Proclamez l’Évangile à tout être vivant ». Tous les chrétiens font partie de l’AFF, et une formation a lieu chaque mardi soir afin que les chrétiens acquièrent des compétences : TM anatiny, TM ivelany, TM an-kalamanjana, etc.',
    },
    en: {
      label: '2017',
      body: 'August: the Regional Synod Office called an extraordinary general meeting of the council members and appointed Pastor RABEARIVELO Lanto as “delegate”. November: Pastor RAZAFIARIZAKA Roland was installed; later, 97% of the votes by stones confirmed the church’s fellowship with him. Pastor RANDRIANOELINA Hanitra and spouse were transferred to FJKM Imeritsiafindra; no problem was found between them and the Antanetibe church.\nGospel Proclamation Work (AFF): “Madagascar, a sheaf of the Gospel” is not only a motto but a command of the Lord: “proclaim the gospel to every living person”. All Christians belong to the AFF, and a training session is held every Tuesday evening so that Christians gain skills: TM anatiny, TM ivelany, TM an-kalamanjana, etc.',
    },
  },
  'town-church#25': {
    fr: {
      label: '2020–2022',
      body: 'En 2020, les activités furent interrompues à cause du COVID-19. Le 30 octobre 2022 fut célébré le 5e anniversaire du FMK ; à cause de l’épidémie, l’église avait été souvent fermée.',
    },
    en: {
      label: '2020–2022',
      body: 'In 2020 activities were interrupted because of COVID-19. On 30 October 2022 the 5th anniversary of the FMK was celebrated; because of the epidemic, the church had often been closed.',
    },
  },
  'town-church#26': {
    fr: {
      label: '2023',
      body: 'Année jubilaire des 150 ans de l’église d’Antanetibe Fitiavana (1873–2023). L’année de célébration s’est achevée le 17 décembre 2023, selon le verset-devise 2 Chroniques 7:16.',
    },
    en: {
      label: '2023',
      body: 'Jubilee year of the 150th anniversary of the church of Antanetibe Fitiavana (1873–2023). The year of celebration ended on 17 December 2023, according to the motto verse 2 Chronicles 7:16.',
    },
  },
};
