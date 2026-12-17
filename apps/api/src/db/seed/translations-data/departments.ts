import type { TranslationSet } from './types.js';

// Données d'amorçage d'une base vide (npm run db:seed) : une fois chargées, la base fait foi. Corriger ou ajouter une fiche se fait
// dans le back office (écran « Traductions »), pas ici ; ce fichier n'est lu ni par l'API ni par le back office.
/**
 * Sampana (clé : slug). `blocks` n'est pas listé ici : il est traduit à partir de la fiche source par `translateBlocks`, avec
 * le lexique ci-dessous. Les noms de personnes ne se traduisent pas ; un titre ou un paragraphe absent du lexique fait échouer
 * le chargement (aucun texte malgache ne passe en silence). Les versets (`verses`) ne sont jamais traduits.
 */
export const DEPARTMENTS: TranslationSet = {
  sa: {
    fr: {
      name: 'École du dimanche',
      title: 'École du dimanche',
      foundedText: '1877, assurée par les pasteurs de l’époque',
      info: 'Un peu plus de 400 enfants en 2023, et 24 enseignants. A célébré ses 135 ans en 2012.',
    },
    en: {
      name: 'Sunday School',
      title: 'Sunday School',
      foundedText: '1877, carried out by the pastors of the time',
      info: 'A little over 400 children in 2023, and 24 teachers. Celebrated its 135th anniversary in 2012.',
    },
  },
  dorkasy: {
    fr: {
      name: 'Département des femmes',
      title: 'Dorkasy, département des femmes',
      foundedText: '1937',
      info: '65 membres, toutes des femmes. Aide chaque année les personnes en difficulté.',
    },
    en: {
      name: 'Women’s department',
      title: 'Dorkasy, women’s department',
      foundedText: '1937',
      info: '65 members, all women. Helps people in need every year.',
    },
  },
  stk: {
    fr: {
      name: 'Département de la jeunesse chrétienne',
      title: 'Département de la jeunesse chrétienne',
      foundedText: '1951',
      info: 'Fondé en 1951 par M. RAZAFIMIHETRA Hippolite.',
    },
    en: {
      name: 'Christian Youth Department',
      title: 'Christian Youth Department',
      foundedText: '1951',
      info: 'Founded in 1951 by Mr RAZAFIMIHETRA Hippolite.',
    },
  },
  'feon-ny-famonjena': {
    fr: {
      name: 'Sous-département',
      title: 'Feon’ny Famonjena',
      foundedText: 'Dimanche 11 juin 1984',
      info: 'Fondé le 11 juin 1984. Les membres sont environ 35 frères et sœurs avec leurs enfants.',
    },
    en: {
      name: 'Sub-department',
      title: 'Feon’ny Famonjena',
      foundedText: 'Sunday 11 June 1984',
      info: 'Founded on 11 June 1984. The members are about 35 siblings with their children.',
    },
  },
  slk: {
    fr: { title: 'SLK', foundedText: '24 octobre 1997', info: 'Fondé le 24 octobre 1997. Environ 52 membres aujourd’hui.' },
    en: { title: 'SLK', foundedText: '24 October 1997', info: 'Founded on 24 October 1997. About 52 members today.' },
  },
  safif: {
    fr: {
      name: 'Département du Réveil',
      title: 'Département du Réveil',
      foundedText: '1997',
      info: '102 membres et 32 bergers (« mpiandry »). A fait construire l’église d’Ambatolahy, dans le Melaky.',
    },
    en: {
      name: 'Revival Department',
      title: 'Revival Department',
      foundedText: '1997',
      info: '102 members and 32 shepherds (“mpiandry”). Built the church of Ambatolahy in Melaky.',
    },
  },
  sampati: {
    fr: {
      name: 'Tily sy Mpanazava (scouts et guides)',
      title: 'Tily sy Mpanazava (scouts et guides)',
      foundedText: '1997, consacré le 25 mai 1997',
      info: 'Consacré le 25 mai 1997, « Fivondronana Oliva » n° 146. Environ 80 enfants encadrés.',
    },
    en: {
      name: 'Tily sy Mpanazava (scouts and guides)',
      title: 'Tily sy Mpanazava (scouts and guides)',
      foundedText: '1997, dedicated on 25 May 1997',
      info: 'Dedicated on 25 May 1997, “Fivondronana Oliva” No. 146. About 80 children in the programme.',
    },
  },
  vfl: {
    fr: { title: 'VFL', foundedText: '23 mai 1999', info: 'Fondé le 23 mai 1999. 53 membres.' },
    en: { title: 'VFL', foundedText: '23 May 1999', info: 'Founded on 23 May 1999. 53 members.' },
  },
  'svm-rf': {
    fr: {
      name: 'Département Vokovokomanga',
      title: 'Département Vokovokomanga',
      foundedText: '2001',
      info: 'Environ 60 membres. A créé le centre d’écoute HYSOPA en 2023.',
    },
    en: {
      name: 'Vokovokomanga Department',
      title: 'Vokovokomanga Department',
      foundedText: '2001',
      info: 'About 60 members. Set up the HYSOPA listening centre in 2023.',
    },
  },
  taniketsa: {
    fr: {
      name: 'Sous-département',
      title: 'Sous-département Taniketsa',
      foundedText: '12 mars 2008',
      info: 'Fondé le 12 mars 2008. A célébré ses 15 ans le 26 mars 2023.',
    },
    en: {
      name: 'Sub-department',
      title: 'Taniketsa sub-department',
      foundedText: '12 March 2008',
      info: 'Founded on 12 March 2008. Celebrated its 15th anniversary on 26 March 2023.',
    },
  },
  vas: {
    fr: {
      name: 'Commission des œuvres sociales',
      title: 'Commission des œuvres sociales',
      foundedText: '16 février 2014',
      info: 'Fondée le 16 février 2014 pour aider les personnes dans le besoin. 35 membres.',
    },
    en: {
      name: 'Social Work Committee',
      title: 'Social Work Committee',
      foundedText: '16 February 2014',
      info: 'Founded on 16 February 2014 to help people in need. 35 members.',
    },
  },
  fmk: {
    fr: {
      name: 'Prédicateurs et catéchistes',
      title: 'Association des prédicateurs et catéchistes',
      foundedText: '18 septembre 2016',
      info: 'Fondée le 18 septembre 2016 par le pasteur Hanitra et les catéchistes.',
    },
    en: {
      name: 'Preachers and catechists',
      title: 'Association of Preachers and Catechists',
      foundedText: '18 September 2016',
      info: 'Founded on 18 September 2016 by Pastor Hanitra and the catechists.',
    },
  },
};

interface Block {
  h?: string;
  p?: string;
  ul?: string[];
  kv?: [string, string][];
  after?: string;
}

type Pair = Record<string, string>;

/** Même texte malgache, quelles que soient les apostrophes, guillemets et espaces utilisés à la saisie. */
const norm = (text: string): string =>
  text.normalize('NFC').replace(/[’‘]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

const lexicon = (entries: [string, string, string][]): Map<string, Pair> =>
  new Map(entries.map(([mg, fr, en]) => [norm(mg), { fr, en }]));

/** Titres de blocs. */
const HEADINGS = lexicon([
  ['Ireo namorona sy filoha nifandimby', 'Fondateurs et présidents successifs', 'Founders and successive chairs'],
  ['Taonjobily na fankalazana efa nandalovana', 'Jubilés et célébrations passés', 'Past jubilees and celebrations'],
  ['Taon-jobily na fankalazana efa nandalovana', 'Jubilés et célébrations passés', 'Past jubilees and celebrations'],
  ['Fanamarihana manokana', 'Remarques particulières', 'Special notes'],
  [
    'Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150',
    'Aujourd’hui, les membres arrivés à l’année jubilaire des 150 ans',
    'Today, the members who reached the 150th jubilee year',
  ],
  ['Ireo ramatoa isany namorona', 'Les femmes qui comptent parmi les fondatrices', 'The women among the founders'],
  ['Ray amandReny namorona', 'Anciens fondateurs', 'Founding elders'],
  ['Ireo ray amandReny namorona', 'Anciens fondateurs', 'Founding elders'],
  ['Ireo filoha nifandimby', 'Présidents successifs', 'Successive chairs'],
  ['Ny chorale nisy', 'Les chorales qui ont existé', 'The choirs that existed'],
  ['Ireo namorona', 'Fondateurs', 'Founders'],
  ['Ireo birao vonjimaika', 'Bureau provisoire', 'Interim board'],
  ['Ny fiforonany', 'Sa création', 'Its founding'],
  ['Ny fandrosoana', 'Son développement', 'Its progress'],
  ['Taona 2011', 'Année 2011', 'Year 2011'],
  ['Taona 2015 – 1 Febroary', 'Année 2015 – 1er février', 'Year 2015 – 1 February'],
  ['10 Martsa 2019', '10 mars 2019', '10 March 2019'],
  ["Ireo mpiandraikitra SOLOFON'I JESE", 'Les responsables de SOLOFON’I JESE', 'The leaders of SOLOFON’I JESE'],
  ['Ny anarana', 'Le nom', 'The name'],
  [
    'Ny komitim-pivondronana namorona',
    'Le comité fondateur du groupe (« fivondronana »)',
    'The founding committee of the group (“fivondronana”)',
  ],
  ['Ireo mpiandraikitra Tily sy Mpanazava', 'Les responsables des Tily et Mpanazava', 'The leaders of the Tily and Mpanazava'],
  [
    "Ireo mpiandraikitra Tily sy Mpanazava amperin'asa",
    'Les responsables des Tily et Mpanazava actuellement en fonction',
    'The Tily and Mpanazava leaders currently serving',
  ],
  [
    "Fanamarihana manokana ho amin'ny taon-jobily 150 taonan'ny fiangonana",
    'Remarque particulière pour l’année jubilaire des 150 ans de l’église',
    'Special note for the church’s 150th jubilee year',
  ],
]);

/** Libellés des paires libellé/valeur. */
const LABELS = lexicon([
  ['Ny Filoha', 'Le président', 'The chair'],
  ['Filoha', 'Président', 'Chair'],
  ['Filoha mpanampy', 'Président adjoint', 'Deputy chair'],
  ['Filoha lefitra', 'Vice-président', 'Vice-chair'],
  ['Lefitra', 'Vice-président', 'Vice-chair'],
  ['Mpitantsoratra', 'Secrétaire', 'Secretary'],
  ['Mpampianatra', 'Enseignants', 'Teachers'],
  ['Mpitahiry vola', 'Gardien de la caisse', 'Cash keeper'],
  ['Mpitam-bola', 'Trésorier', 'Treasurer'],
  ['Mpitantsoratry ny vola', 'Secrétaire financier', 'Financial secretary'],
  ['Mpitantsoratry ny vola + PV', 'Secrétaire financier + procès-verbaux', 'Financial secretary + minutes'],
  ['Mpitantsoratra 1', 'Secrétaire 1', 'Secretary 1'],
  ['Mpitantsoratra 2', 'Secrétaire 2', 'Secretary 2'],
  ['Mpitantsoratra PV', 'Secrétaire (procès-verbaux)', 'Secretary (minutes)'],
  ['Sekretera PV', 'Secrétaire (procès-verbaux)', 'Secretary (minutes)'],
  ['Sekretera Vola', 'Secrétaire financier', 'Financial secretary'],
  ['Mpanolon-tsaina', 'Conseiller', 'Adviser'],
  ['Mpanolo-tsaina', 'Conseiller', 'Adviser'],
  ['Mpanolontsaina', 'Conseiller', 'Adviser'],
  ['Mpandinim-bola', 'Contrôleur financier', 'Financial auditor'],
  ['Mpikambana', 'Membres', 'Members'],
  ['Mpiandraikitra 1', 'Responsable 1', 'Leader 1'],
  ['Chef Chorale', 'Chef de chorale', 'Choir leader'],
  ['Birao', 'Membre du bureau', 'Board member'],
]);

/** Valeurs et éléments de liste qui ne sont pas des noms de personnes. */
const ITEMS = lexicon([
  ['2012: fankalazana ny faha-75 taona', '2012 : célébration des 75 ans', '2012: celebration of the 75th anniversary'],
  ['2022: fankalazana ny faha-85 taona', '2022 : célébration des 85 ans', '2022: celebration of the 85th anniversary'],
  ["Fanampiana ho an'ny sahirana isan-taona.", 'Aide annuelle aux personnes en difficulté.', 'Yearly help for people in need.'],
  [
    "Fizarana fitaovana ho an'ny mpanala fanadinana.",
    'Distribution de matériel aux candidats aux examens.',
    'Distribution of supplies to students sitting exams.',
  ],
  [
    "Tsangambato'ny faha-85 taona: fanolorana varavarankely enina (06).",
    'Monument des 85 ans : don de six (06) fenêtres.',
    'Memorial of the 85th anniversary: the gift of six (06) windows.',
  ],
  ["Fanevan'i Davida", 'Fanevan’i Davida', 'Fanevan’i Davida'],
  ['FIKRIMA', 'FIKRIMA', 'FIKRIMA'],
  ["Feon'ny Famonjena", 'Feon’ny Famonjena', 'Feon’ny Famonjena'],
  ['TAKRIVA', 'TAKRIVA', 'TAKRIVA'],
  ['STKM', 'STKM', 'STKM'],
  ['STK SPORT', 'STK SPORT', 'STK SPORT'],
  ['Faha-10 taona (1997-2007)', '10 ans (1997-2007)', '10th anniversary (1997-2007)'],
  ['Faha-15 taona (1997-2012)', '15 ans (1997-2012)', '15th anniversary (1997-2012)'],
  ['Faha-20 taona (1997-2017)', '20 ans (1997-2017)', '20th anniversary (1997-2017)'],
  ['Jobily faha-25 taona (1997-2022)', 'Jubilé des 25 ans (1997-2022)', '25th anniversary jubilee (1997-2022)'],
  ['10 taona', '10 ans', '10 years'],
  ['15 taona', '15 ans', '15 years'],
  ['20 taona', '20 ans', '20 years'],
  ["25 taona: mbola ao anatin'ny fankalazana", '25 ans : célébration encore en cours', '25 years: the celebration is still under way'],
  ['2009: faha-10 taona', '2009 : 10e anniversaire', '2009: 10th anniversary'],
  ['2015: faha-15 taona', '2015 : 15e anniversaire', '2015: 15th anniversary'],
  ['2021: faha-20 taona', '2021 : 20e anniversaire', '2021: 20th anniversary'],
  [
    "Mivory in-2 isam-bolana, dia ny faha-2 amin'ny volana (alahady faha-2) sy faha-4 (alahady faha-4).",
    'Se réunit deux fois par mois : le 2e et le 4e dimanche.',
    'Meets twice a month: on the 2nd and 4th Sundays.',
  ],
  [
    'Misy ny fidiram-bola maharitra (fiompiana akoho fakana nofo).',
    'Il existe une source de revenus durable (élevage de poulets de chair).',
    'There is a lasting source of income (broiler chicken farming).',
  ],
  [
    'Manao asa vavolombelona isan-taona any "DIDIPOITRA FAOBE".',
    'Fait chaque année un travail de témoignage à « DIDIPOITRA FAOBE ».',
    'Does a witnessing mission every year at “DIDIPOITRA FAOBE”.',
  ],
  ['53 isa (47 mianadahy)', '53 (dont 47 « mianadahy », frères et sœurs)', '53 (of whom 47 “mianadahy”, siblings)'],
  ['manodidina 35 mianadahy mianaka', 'environ 35 frères et sœurs avec leurs enfants', 'about 35 siblings with their children'],
  ['manodidina 60 isa', 'environ 60', 'about 60'],
  ['52 eo ho eo', 'environ 52', 'about 52'],
  ['35 isa', '35', '35'],
  ['miisa 30', '30', '30'],
  ['Mlle Eliane (efa maty)', 'Mlle Eliane (décédée)', 'Miss Eliane (deceased)'],
]);

/** Paragraphes (`p`, `after`) : un paragraphe malgache complet par entrée. */
const TEXTS = lexicon([
  [
    "Ny taona 2012 no nankalazaina ny jobily faha-135 taona ny sampana Sekoly Alahady, izay notarihan'ny Filoha S.A RAVAOAHARISOA Jeannine sy ireo birao niaraka taminy.",
    'En 2012, le département de l’École du dimanche célébra son jubilé des 135 ans, sous la direction de RAVAOAHARISOA Jeannine, président(e) de l’École du dimanche, et du bureau qui l’entourait.',
    'In 2012 the Sunday School department celebrated its 135th-anniversary jubilee, led by the Sunday School chair RAVAOAHARISOA Jeannine and the board members with the chair.',
  ],
  [
    "Isaorana an'Andriamanitra fa tamin'ny taona 1940 dia niisa 20 teo ny isan'ny S.A tamin'izany, fa ankehitriny kosa dia 400 mahery kely eo ny isan'ireo ankizy S.A. amin'izao fankalazana ny faha-150 taonan'ny fiangonana izao.",
    'Nous rendons grâce à Dieu : en 1940, l’École du dimanche comptait environ 20 enfants, alors qu’aujourd’hui, pour la célébration des 150 ans de l’église, ils sont un peu plus de 400.',
    'We thank God: in 1940 the Sunday School had about 20 children, whereas today, at this celebration of the church’s 150th anniversary, there are a little over 400.',
  ],
  ['Miisa 65 mirahavavy.', 'Au nombre de 65 femmes.', '65 women in all.'],
  ['Itompokolahy RAZAFIMIHETRA Hippolite.', 'M. RAZAFIMIHETRA Hippolite.', 'Mr RAZAFIMIHETRA Hippolite.'],
  [
    `Taona 1970: nisy chorale anankiroa, dia ny "Akon'ny Martiora" sy ny "Fanevan'i Davida".\nNisy chorale telo ihany koa: "Feon'ny famonjena" (1983-1984). Rehefa nitsangana ny ZF dia tsy maintsy nasiana anarana ny STK, izay no niteraka ny TAKRIVA (1989). Izay tsy niditra antoko mpihira dia mpikambana STK tsotra.\nNisy ihany koa ny FIKRIMA (fikambanan'ny maintimolaly) ny taona 1990. Rava noho ny disadisa tamin'i Pasitera JAFETRA.\n2001: niorenan'ny STKM (Sampana Tanora Kristiana Mpihira).\nTaona 2000: ankoatry ny zana-tsokajy mpihira dia nisy koa STK SPORT (fanatanjahan-tena) izay notarihan'Itompokolahy RAHAJAMANANA (Dida).`,
    '1970 : il y avait deux chorales, « Akon’ny Martiora » et « Fanevan’i Davida ».\nIl y eut aussi trois chorales : « Feon’ny famonjena » (1983-1984). Lorsque le ZF fut créé, le STK dut recevoir un nom, ce qui donna naissance au TAKRIVA (1989). Ceux qui n’avaient pas rejoint un groupe de chant étaient de simples membres du STK.\nIl y eut aussi le FIKRIMA (association des « maintimolaly ») en 1990. Il fut dissous à cause d’un différend avec le pasteur JAFETRA.\n2001 : création du STKM (Département de la jeunesse chrétienne chantante).\nAnnée 2000 : outre les sous-groupes de chant, il y eut aussi le STK SPORT (sport), dirigé par M. RAHAJAMANANA (Dida).',
    '1970: there were two choirs, “Akon’ny Martiora” and “Fanevan’i Davida”.\nThere were also three choirs: “Feon’ny famonjena” (1983-1984). When the ZF was set up, the STK had to be given a name, which gave rise to the TAKRIVA (1989). Those who had not joined a singing group were ordinary STK members.\nThere was also the FIKRIMA (association of the “maintimolaly”) in 1990. It was dissolved because of a dispute with Pastor JAFETRA.\n2001: the STKM was founded (Christian Youth Department – singers).\nYear 2000: besides the singing subgroups there was also STK SPORT (sports), led by Mr RAHAJAMANANA (Dida).',
  ],
  [
    'Ary ireo andiana katekomena noraisina ho MFT ny 11/06/1984.',
    'Et les groupes de catéchumènes furent reçus comme MFT le 11/06/1984.',
    'And the catechumen groups were received as MFT on 11/06/1984.',
  ],
  ['5 taona – 15 taona – 25 taona – 35 taona.', '5 ans – 15 ans – 25 ans – 35 ans.', '5 years – 15 years – 25 years – 35 years.'],
  ['Ohabolana 27:2.', 'Proverbes 27:2.', 'Proverbs 27:2.'],
  [
    "Tamin'ny fankalazana ny faha-20 taonan'ny SLK 2017 dia tafatsangana ny Zanatsokajy SOLOFON'I JESE na ZLK, io no tsangambaton'ny SLK/20 TAONA.",
    'Lors de la célébration des 20 ans du SLK en 2017, fut créé le sous-groupe SOLOFON’I JESE, ou ZLK, qui est le monument commémoratif du SLK/20 ANS.',
    'At the celebration of the SLK’s 20th anniversary in 2017, the subgroup SOLOFON’I JESE, or ZLK, was set up; it is the memorial of the SLK/20 YEARS.',
  ],
  [
    `Pasteur JAFETRA no mpitandrina tamin'izany (Mama Bako, Neny Rasoarizay, kapiteny Liva, Mlle Sahondra). Noho ny maha samihafa ny toby nanokanana azy ireo anefa dia tsy tafatsangana mihintsy ny sampana, fa ny asa sy fampaherezana isaky ny alahady faha-5 kosa dia notanterahana ihany.\nTamin'ny taona 1999 anefa Pasteur Hanitra no mpitandrina. Rehefa niampy roa (02) ny mpiandry dia niseho ny asan'ny Tompo ka zazavavy kely iray narary no nataon'ny Tompo fitaovana. Novoriana ny mpiandry hiasa ary rehefa vita ny asa dia nifanaraka ny rehetra fa handeha aroso ny asa. Natsangana ny birao ka sefala no natao mpitarika.`,
    'Le pasteur JAFETRA était alors le pasteur (Mama Bako, Neny Rasoarizay, le capitaine Liva, Mlle Sahondra). Mais, comme les camps où ils avaient été consacrés étaient différents, le département ne fut jamais mis sur pied ; seuls le travail et l’exhortation du 5e dimanche de chaque mois furent assurés.\nEn 1999, toutefois, le pasteur Hanitra était le pasteur. Lorsque deux (02) bergers de plus se joignirent à eux, l’œuvre du Seigneur se manifesta : une petite fille malade fut utilisée par le Seigneur comme instrument. Les bergers furent réunis pour travailler et, une fois le travail accompli, tous convinrent que l’œuvre irait de l’avant. Un bureau fut constitué, avec un « sefala » comme dirigeant.',
    'Pastor JAFETRA was the pastor at that time (Mama Bako, Neny Rasoarizay, Captain Liva, Miss Sahondra). But because the camps where they had been consecrated were different, the department was never set up; only the work and encouragement on the 5th Sunday of each month were carried out.\nIn 1999, however, Pastor Hanitra was the pastor. When two (02) more shepherds joined, the work of the Lord appeared: a sick little girl was used by the Lord as an instrument. The shepherds were gathered to work and, once the work was done, everyone agreed that the work would go forward. A board was set up, with a “sefala” as leader.',
  ],
  [
    `Niroso hatrany ny asa ka nentina ihany koa ireo mpandray efa hita fa matotra mba hihira sy hitazona ny marary. Resy lahatra izy ireo hiditra Sefala hanao mpiandry ka nisy fito (7) mianadahy izy ireo teo, dia tsy nijanona intsony ny asa-pifohazana teto amin'ny fiangonana.\nAmin'izao ankehitriny izao dia miisa 102 ny mpikambana; ary miisa 32 ny mpiandry. Teraka ihany koa ny seham-pitaizana "Ny Feo Miantso" tamin'ny 27 Febroary 2022 ka miisa 70 ny mpikambana.`,
    'L’œuvre progressa sans cesse, et l’on amena aussi les « mpandray » (ceux qui reçoivent) dont la solidité était avérée, pour chanter et soutenir les malades. Convaincus d’entrer dans le « Sefala » pour devenir bergers, ils furent sept (7) frères et sœurs, et l’œuvre de réveil ne s’arrêta plus dans l’église.\nAujourd’hui, les membres sont au nombre de 102 et les bergers au nombre de 32. La section de formation « Ny Feo Miantso » est aussi née le 27 février 2022, avec 70 membres.',
    'The work kept moving forward, and the “mpandray” (those who receive) who had proved steady were brought along too, to sing and to stay with the sick. Convinced to enter the “Sefala” and become shepherds, they numbered seven (7) siblings, and the revival work never stopped again in the church.\nToday there are 102 members and 32 shepherds. The training section “Ny Feo Miantso” was also born on 27 February 2022, with 70 members.',
  ],
  [
    'Nomena ny anarana hoe FIVONDRONANA OLIVA, mitondra ny laharana 146ème.',
    'Il reçut le nom de FIVONDRONANA OLIVA, portant le numéro 146e.',
    'It was given the name FIVONDRONANA OLIVA, bearing the number 146th.',
  ],
  [
    "Ireo ankizy nobeazina tao amin'ny Tily sy Mpanazava: miisa 60 ankizy.",
    'Les enfants encadrés au sein des Tily et Mpanazava : 60 enfants.',
    'The children in the Tily and Mpanazava programme: 60 children.',
  ],
  [
    "Ny isan'ny ankizy beazina: eo amin'ny 80 isa eo ho eo.",
    'Le nombre d’enfants encadrés : environ 80.',
    'The number of children in the programme: about 80.',
  ],
  [
    `Ny ankamaroan'ny mpiangona eto Antanetibe dia efa nandalo tao anaty sampana Mpanazava sy Tily 146ème, ary ny sampana tsirairay avy dia ahitana Mpanazava na Tily.\nAo anatin'izao fankalazana ny 25 taonan'ny sampana izao dia efa nisy ny tsangambato izay natao dia ny nitondra ny ankizy nilasy tany Mahajanga sy ny tsangambato hita maso izay mipetraka ao amin'ny fiangonana.\nAraka ny fandaminan'ny fiangonana dia tsy nofaranana ny taom-pankalazana noho izy nifanojo tamin'ity fankalazana taon-jobily faha-150 ity.`,
    'La plupart des fidèles d’Antanetibe sont déjà passés par le département des Mpanazava et Tily 146e, et chaque département compte des Mpanazava ou des Tily.\nDans le cadre de cette célébration des 25 ans du département, des monuments commémoratifs ont déjà été réalisés : l’un a consisté à emmener les enfants en excursion à Mahajanga, l’autre est le monument visible installé dans l’église.\nSelon l’organisation de l’église, l’année de célébration n’a pas été clôturée, car elle a coïncidé avec la célébration de l’année jubilaire des 150 ans.',
    'Most of the worshippers in Antanetibe have already been through the Mpanazava and Tily 146th department, and each department includes Mpanazava or Tily.\nWithin this celebration of the department’s 25th anniversary, memorials have already been made: one was taking the children on a trip to Mahajanga, the other is the visible monument set up in the church.\nAccording to the church’s arrangements, the year of celebration was not closed, because it coincided with this celebration of the 150th jubilee year.',
  ],
  [
    'Faha-10 taona RF: nanao tsangambato fanorenana fiangonana tany TSANGAMBATO BETSIZARAINA Mahanoro, synodamparitany faha-32 (krifata), ny taona 2015-2016.',
    '10e anniversaire du RF : réalisation d’un monument commémoratif sous la forme de la construction d’une église à TSANGAMBATO BETSIZARAINA, Mahanoro, 32e synode régional (« krifata »), en 2015-2016.',
    '10th anniversary of the RF: a memorial was made in the form of building a church at TSANGAMBATO BETSIZARAINA, Mahanoro, 32nd regional synod (“krifata”), in 2015-2016.',
  ],
  [
    `Ny sampana Vokovokomanga dia manana Rantsana Fanantenana, ivondronan'ny ankizy sy tanora beazina. Manana ivon-toerana fanabeazana (atelier) koa.\nTaon-jobily fahafahana: nanangana ny "ivon-toerana fihainoana (centre d'écoute) HYSOPA" ity taona 2023 ity ho an'ny SVM, ho an'ireo olona maniry ny ho afaka.`,
    'Le département Vokovokomanga a une « Rantsana Fanantenana » (branche de l’Espérance), groupe d’enfants et de jeunes encadrés. Il dispose aussi d’un centre de formation (atelier).\nAnnée jubilaire de la libération : le « centre d’écoute HYSOPA » a été créé cette année 2023 pour le SVM, à l’intention des personnes qui désirent être libérées.',
    'The Vokovokomanga department has a “Rantsana Fanantenana” (Branch of Hope), a group of children and young people in its programme. It also has a training centre (workshop).\nJubilee year of freedom: the “listening centre (centre d’écoute) HYSOPA” was set up this year, 2023, for the SVM, for people who wish to be set free.',
  ],
  [
    'Fankalazana ny faha-15 taona nijoroana ny Alahady 26 Martsa 2023.',
    'Célébration des 15 ans d’existence le dimanche 26 mars 2023.',
    'Celebration of its 15th year of existence on Sunday 26 March 2023.',
  ],
  [
    "Ho fiangonana vonona ny amin'ny fihavian'i Jesoa Kristy anie ny FJKM Antanetibe Fitiavana.",
    'Puisse le FJKM Antanetibe Fitiavana être une église prête pour la venue de Jésus-Christ.',
    'May FJKM Antanetibe Fitiavana be a church ready for the coming of Jesus Christ.',
  ],
  [
    "Natsangana ny VAS satria marobe ireo mila vonjy manantona ny fiangonana. Nanao antso teto anivon'ny Kristiana izay vonona hanohana sy hifanampy amin'ny asa. Nampandalovina ny mpihevi-draharaha ary natsangana ny birao. Isaorana ny Tompo fa mandroso ny asan'ny fiangonana (VAS).",
    'Le VAS fut créé parce que beaucoup de personnes dans le besoin s’adressaient à l’église. Un appel fut lancé parmi les chrétiens prêts à soutenir l’œuvre et à s’entraider. Le projet fut soumis au conseil de l’église, puis un bureau fut constitué. Nous rendons grâce au Seigneur : l’œuvre de l’église (VAS) avance.',
    'The VAS was set up because many people in need came to the church. A call was made among the Christians who were ready to support the work and help one another. The council members were consulted and a board was formed. We thank the Lord that the work of the church (VAS) is moving forward.',
  ],
  [
    "Fankalazana ny faha-5 taona nijoroana: 30 Oktobra 2022 no nankalazana noho ny valan'aretina CORONA, nihidy matetika ny fiangonana.",
    'Célébration des 5 ans d’existence : elle eut lieu le 30 octobre 2022, à cause de l’épidémie de CORONA qui avait souvent fait fermer l’église.',
    'Celebration of its 5th year of existence: it took place on 30 October 2022, because of the CORONA epidemic, which had often closed the church.',
  ],
  [
    "Ny taona 2022 dia nataon'ny synodamparitany andrefana SPAA10 ho FMK/VF ny anarany, izany hoe miampy ny vita fiofanana.",
    'En 2022, le synode régional de l’ouest SPAA10 a nommé l’association FMK/VF, c’est-à-dire en y ajoutant ceux qui ont terminé la formation (« vita fiofanana »).',
    'In 2022 the western regional synod SPAA10 renamed it FMK/VF, that is, adding those who have completed training (“vita fiofanana”).',
  ],
]);

/** Remplacements dans les noms de personnes et leurs titres (liste et valeurs), dans cet ordre : [malgache, français, anglais]. */
const TOKENS: [string, string, string][] = [
  ['(Mpisolo toerana)', '(suppléant)', '(deputy)'],
  ['(katekista)', '(catéchiste)', '(catechist)'],
  [', Mpitandrina', ', pasteur', ', pastor'],
  [', diakona', ', diacre', ', deacon'],
  ['Birao: ', 'Bureau : ', 'Board: '],
  ['Mpanolo-tsaina: ', 'Conseiller : ', 'Adviser: '],
  ['Itompokolahy ', 'M. ', 'Mr '],
  ['Andriamatoa ', 'M. ', 'Mr '],
  ['Ramatoa ', 'Mme ', 'Mrs '],
  ['Katekista ', 'Catéchiste ', 'Catechist '],
  ['Pasteur ', 'Pasteur ', 'Pastor '],
  ['Mr ', 'M. ', 'Mr '],
  ['Mlle ', 'Mlle ', 'Miss '],
  [' sy ', ' et ', ' and '],
];

function lookup(map: Map<string, Pair>, text: string, locale: string, what: string): string {
  const found = map.get(norm(text))?.[locale];
  if (found === undefined) throw new Error(`traduction manquante (${what}, ${locale}) : ${text.slice(0, 80)}`);
  return found;
}

/** Un élément de liste ou une valeur : phrase du lexique, sinon nom de personne avec ses titres traduits. */
function item(text: string, locale: string): string {
  const known = ITEMS.get(norm(text))?.[locale];
  if (known !== undefined) return known;
  const column = locale === 'fr' ? 1 : locale === 'en' ? 2 : 0;
  if (column === 0) throw new Error(`langue sans lexique des sampana : ${locale}`);
  return TOKENS.reduce((out, token) => out.split(token[0]).join(token[column] ?? token[0]), text);
}

/** Traduit les blocs d'une fiche de sampana en gardant leur structure ; locale inconnue du lexique ⇒ erreur. */
export function translateBlocks(blocks: unknown, locale: string): unknown {
  if (!Array.isArray(blocks)) return blocks;
  return (blocks as Block[]).map((block) => ({
    ...(block.h !== undefined && { h: lookup(HEADINGS, block.h, locale, 'titre') }),
    ...(block.p !== undefined && { p: lookup(TEXTS, block.p, locale, 'paragraphe') }),
    ...(block.ul !== undefined && { ul: block.ul.map((entry) => item(entry, locale)) }),
    ...(block.kv !== undefined && {
      kv: block.kv.map(([label, value]) => [lookup(LABELS, label, locale, 'libellé'), item(value, locale)]),
    }),
    ...(block.after !== undefined && { after: lookup(TEXTS, block.after, locale, 'paragraphe') }),
  }));
}
