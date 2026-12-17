import type { TranslationSet } from './types.js';

// Données d'amorçage d'une base vide (npm run db:seed) : une fois chargées, la base fait foi. Corriger ou ajouter une fiche se fait
// dans le back office (écran « Traductions »), pas ici ; ce fichier n'est lu ni par l'API ni par le back office.
/**
 * Jobily (clé : numéro d'anniversaire). `whenLabel` ne contient que des années : il est repris tel quel (une fiche n'est
 * approuvable que si tous ses champs remplis ont une traduction) ; le 130e n'en a pas dans la source.
 * Quelques passages de 140 et 150 ans reprennent des termes que la source ne définit pas (« akany », « mpandray ») : à relire.
 */
export const JUBILEES: TranslationSet = {
  '100': {
    fr: {
      title: 'Jubilé des 100 ans',
      whenLabel: '1973',
      leadText: 'Célébration du « Jubilé des 100 ans », dirigée par le pasteur RAZAFINDRAKOTO Alphonse.',
      facts: [
        'Ce fut la première célébration d’une année jubilaire de l’église.',
        'Ces célébrations anniversaires ne faisaient pas encore partie de la vie de l’église LMS ; l’église d’ici était déjà FJKM à l’époque.',
      ],
    },
    en: {
      title: 'Jubilee of 100 years',
      whenLabel: '1973',
      leadText: 'Celebration of the “100-year Jubilee”, led by Pastor RAZAFINDRAKOTO Alphonse.',
      facts: [
        'It was the church’s first jubilee-year celebration.',
        'Such anniversary celebrations were not yet part of the life of the LMS church; the church here was already FJKM by then.',
      ],
    },
  },
  '115': {
    fr: {
      title: '115 ans',
      whenLabel: '1988',
      leadText: 'Le pasteur RAJOMALAHY Joseph et l’église célébrèrent le 115e anniversaire en 1988.',
      facts: [
        'Une plaque de pierre fut réalisée pour la gloire de Dieu et en mémoire de son serviteur RAZAFINDRAKOTO Alphonse, qui conduisit Antanetibe pendant 38 ans (1948–1986).',
      ],
    },
    en: {
      title: '115 years',
      whenLabel: '1988',
      leadText: 'Pastor RAJOMALAHY Joseph and the church celebrated the 115th anniversary in 1988.',
      facts: [
        'A stone plaque was made for the glory of God and in memory of his servant RAZAFINDRAKOTO Alphonse, who led Antanetibe for 38 years (1948–1986).',
      ],
    },
  },
  '120': {
    fr: {
      title: '120 ans',
      whenLabel: '1993',
      leadText: 'L’église célébra ses 120 ans, et le pasteur RASOLOMANANA Jafetra conduisit cette année de célébration.',
    },
    en: {
      title: '120 years',
      whenLabel: '1993',
      leadText: 'The church celebrated its 120th anniversary, and Pastor RASOLOMANANA Jafetra led that year of celebration.',
    },
  },
  '130': {
    fr: { title: '130 ans', leadText: 'Année jubilaire des 130 ans, conduite par le comité de célébration.' },
    en: { title: '130 years', leadText: 'Jubilee year of the 130th anniversary, led by the celebration committee.' },
  },
  '135': {
    fr: {
      title: '135 ans',
      whenLabel: '2008 – 2009',
      leadText: 'L’église rendit gloire à Dieu pour ses 135 ans. Les travaux réalisés furent inaugurés le 27 décembre 2009.',
      facts: [
        'Chantiers pour la célébration : salle de réflexion, sanitaires (fosse septique), chaire et autel, clocher, local du sacristain et amélioration du presbytère R+2.',
        'L’« Entreprise Dr RADO » (RAZAFINDRATSIMBA Adrien) réalisa les travaux.',
      ],
    },
    en: {
      title: '135 years',
      whenLabel: '2008 – 2009',
      leadText: 'The church gave glory to God for its 135 years. The completed works were dedicated on 27 December 2009.',
      facts: [
        'Works for the celebration: a reflection room, toilets (septic tank), pulpit and altar, tower, the sacristan’s room and improvement of the R+2 parsonage.',
        'The “Entreprise Dr RADO” (RAZAFINDRATSIMBA Adrien) carried out the works.',
      ],
    },
  },
  '140': {
    fr: {
      title: '140 ans',
      whenLabel: '2013 · 1873–2013',
      leadText:
        'Célébration des 140 ans (1873–2013). Au nord du bâtiment de l’église se trouvait un terrain : il n’appartenait pas à l’église, mais fut prêté pour en faire un parking.',
      facts: [
        'Les représentants du Bureau de l’église s’adressèrent aux propriétaires du terrain : RATOVONIRINA Martin et ses frères et sœurs (descendants de M. RAZAFINDRABE Justin), fidèles d’Antanetibe. Ils ne firent aucune difficulté et dirent : « L’église est notre bien commun. »',
        'Le prix de ce terrain aurait dû être d’environ 7 000 000 Ar, mais, en contribution à l’œuvre de l’église, la fratrie le fixa à 5 000 000 Ar, que l’église devait verser d’avance.',
        'Les fonds collectés dépassèrent le prix du terrain : on en fit donc un bâtiment d’extension, de 155 m² au sol, afin de pouvoir accueillir les fidèles, surtout lors des grandes occasions.',
        'La « structure » sera solide afin de pouvoir la prolonger : on pourra ajouter 3 étages au-dessus, le niveau du bas servant de lieu de culte.',
        'Chacun donna avec amour selon ses moyens, au moyen de cartes en forme de brique : 5 000 Ar, 20 000, 100 000, 200 000 ou 1 000 000 Ar. On pouvait renouveler ou répéter sa participation.',
        'Le « coulage » de la « dalle » : tous les fidèles vinrent, dès la fin du culte de 9 h du matin. On ne s’arrêta pas même en plein midi, le travail se poursuivit durant la nuit et s’acheva le lendemain à 9 h du matin.',
        'La hauteur du bâtiment sera relevée de 4,50 m, avec la charpente à fermes métalliques et le toit « galvabac ». ANDRIANARIMINO Selisoa Spendler en fut le constructeur ; l’entreprise « Espace Metallique », créée par des frères de l’assemblée, réalisa les travaux.',
        '« 20 – 17 » : gloire rendue à Dieu pour les 20 ans de ministère pastoral et les 17 années de service au Seigneur partagées entre le FJKM Antanetibe et le pasteur RANDRIANOELINA Hanitra et sa famille. En 21 ans de travail commun du pasteur Hanitra et de l’église, de très nombreuses et grandes œuvres ont été menées à bien.',
      ],
    },
    en: {
      title: '140 years',
      whenLabel: '2013 · 1873–2013',
      leadText:
        'Celebration of 140 years (1873–2013). North of the church building there was a piece of land: it did not belong to the church, but was lent to make a car park.',
      facts: [
        'The representatives of the Church Board approached the landowners: RATOVONIRINA Martin and his siblings (descendants of Mr RAZAFINDRABE Justin), worshippers at Antanetibe. They made no difficulty and said: “The church is something we share.”',
        'The price of this land should have been about 7,000,000 Ar, but as their contribution to the work of the church the siblings set it at 5,000,000 Ar, which the church had to pay in advance.',
        'The money collected exceeded the price of the land, so an extension building was made, with a floor area of 155 m², to be able to receive the worshippers, especially on major occasions.',
        'The “structure” will be built strong so that it can be continued: 3 floors can be added above, the lower level serving as a place of worship.',
        'Everyone gave lovingly according to their means, using brick-shaped cards: 5,000 Ar, 20,000, 100,000, 200,000 or 1,000,000 Ar. Contributions could be renewed or repeated.',
        'The “coulage” (pouring) of the “dalle” (slab): all the worshippers came, starting when the 9 a.m. service ended. They did not stop even at midday, the work continued through the night and was finished the next day at 9 a.m.',
        'The height of the building will be raised by 4.50 m, with the metal-truss framework and the “galvabac” roof. ANDRIANARIMINO Selisoa Spendler was the builder; the company “Espace Metallique”, set up by brothers from the congregation, carried out the work.',
        '“20 – 17”: glory given to God for the 20 years of pastoral ministry and the 17 years of service to the Lord shared between FJKM Antanetibe and Pastor RANDRIANOELINA Hanitra and family. In the 21 years that Pastor Hanitra and the church worked together, a great many major works were completed.',
      ],
    },
  },
  '150': {
    fr: {
      title: 'Jubilé d’or des 150 ans',
      whenLabel: '1873 – 2023',
      leadText:
        'Année jubilaire des 150 ans de l’église d’Antanetibe Fitiavana. L’année de célébration s’est achevée le 17 décembre 2023.',
      facts: [
        'La salle commémorative des 150 ans est achevée ; elle est offerte à l’église en reconnaissance du service rendu par toute la famille de la foi.',
        'Après novembre 2017, le pasteur RAZAFIARIZAKA Roland a fait réaliser la finition du gros œuvre (« akany ») et d’autres compléments, puis la « dalle » R+2 et R+3.',
        'Les travaux durent être interrompus en 2020 à cause du COVID-19.',
        'Pour les 150 ans, les fidèles ont nettoyé la salle du premier étage afin qu’elle puisse servir à tout usage nécessaire.',
        'Nous avons confiance et croyons que s’est aussi dressée et renouvelée la « Maison de l’Esprit » (« Trano Fanahy »), l’instrument choisi, le Temple de Dieu : toi et moi, où reposent les yeux de Dieu et le cœur de Dieu à jamais.',
        'Le président du comité remercie le pasteur en charge RAZAFIARIZAKA Roland, le Bureau et tout le Comité des 150 ans, qui ont accompagné cette année jubilaire.',
      ],
    },
    en: {
      title: 'Golden jubilee, 150 years',
      whenLabel: '1873 – 2023',
      leadText:
        'Jubilee year of the 150th anniversary of the church of Antanetibe Fitiavana. The year of celebration ended on 17 December 2023.',
      facts: [
        'The memorial hall of the 150th anniversary is complete; it is presented to the church in recognition of the service of the whole family of faith.',
        'After November 2017, Pastor RAZAFIARIZAKA Roland had the finishing of the main structure (“akany”) and other additions carried out, and later the R+2 and R+3 “dalle” (slab).',
        'Work had to be interrupted in 2020 because of COVID-19.',
        'For the 150th anniversary, the worshippers cleaned the room on the first floor so that it can be used for whatever need arises.',
        'We trust and believe that the “Trano Fanahy” (House of the Spirit), the chosen instrument, the Temple of God, has also been raised and renewed: you and I, where God’s eyes and God’s heart are for ever.',
        'The Chair of the Committee thanks the Pastor in charge, RAZAFIARIZAKA Roland, the Board and the whole 150th Anniversary Committee, who accompanied this jubilee year.',
      ],
    },
  },
};
