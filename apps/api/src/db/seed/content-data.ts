// Généré par apps/api/scripts/convert-prototype-content.mjs d'après fjkm-backoffice/src/seed.json : ne pas éditer à la main.
// Contenu historique de l'église tel que le prototype le fournit ; un texte absent reste absent.

type Status = 'draft' | 'published';
interface Base {
  status: Status;
  updatedAt: string;
}
export interface SeedPerson extends Base { slug: string; name: string; roleLabel: string | null; groupSlug: string; yearsLabel: string | null; note: string | null }
export interface SeedPastor extends Base { name: string; yearsLabel: string | null; startYear: number | null; endYear: number | null; isCurrent: boolean }
export interface SeedEntry extends Base { label: string; categorySlug: string | null; text: string; personSlugs: string[] }
export interface SeedDepartment extends Base { slug: string; code: string; name: string | null; title: string; foundedYear: number | null; foundedText: string | null; info: string | null; verses: { text: string; ref?: string }[] }
export interface SeedJubilee extends Base { n: number; title: string; whenLabel: string | null; leadText: string | null; facts: string[] }
export interface SeedContent {
  persons: SeedPerson[];
  pastors: SeedPastor[];
  fiainana: SeedEntry[];
  fiangonana: SeedEntry[];
  departments: SeedDepartment[];
  jubilees: SeedJubilee[];
}

export const CONTENT: SeedContent = {
  "persons": [
    {
      "slug": "rakotomanga-i-1886-1964",
      "name": "RAKOTOMANGA I",
      "roleLabel": "Dadabe · mpitantsoratry ny fiangonana nandritra ny taona maro · maritrano (maçon)",
      "groupSlug": "mpitantara",
      "yearsLabel": "1886 – 1964",
      "note": "Taona 1920: nanome tany hanorenana ny fiangonana amin’izao fotoana izao. Taona 1957: nanao ny maritrano ny trano lehibe. Nodimandry ny taona 1964.",
      "status": "published",
      "updatedAt": "2026-11-29T12:44:12.328Z"
    },
    {
      "slug": "ratovelo-1879-1975",
      "name": "RATOVELO",
      "roleLabel": "Dadabe · Raiamandreny namela tantara",
      "groupSlug": "mpitantara",
      "yearsLabel": "1879 – 1975",
      "note": null,
      "status": "published",
      "updatedAt": "2026-10-23T12:44:12.328Z"
    },
    {
      "slug": "razanajandry-victoire-1922-2000",
      "name": "RAZANAJANDRY Victoire",
      "roleLabel": "Mama · Raiamandreny namela tantara",
      "groupSlug": "mpitantara",
      "yearsLabel": "1922 – 2000",
      "note": null,
      "status": "published",
      "updatedAt": "2026-09-16T12:44:12.328Z"
    },
    {
      "slug": "razafindrakoto-jean-robert-taonjobily-faha-150-2023",
      "name": "RAZAFINDRAKOTO Jean Robert",
      "roleLabel": "Mpanoratra ny tantaran’ny fiangonana",
      "groupSlug": "mpitantara",
      "yearsLabel": "Taonjobily faha 150 · 2023",
      "note": null,
      "status": "published",
      "updatedAt": "2026-08-10T12:44:12.328Z"
    },
    {
      "slug": "atoa-rakotoarison-hiaja-faha-130-taona",
      "name": "Atoa RAKOTOARISON Hiaja",
      "roleLabel": "Filohan’ny komity fankalazana",
      "groupSlug": "komity",
      "yearsLabel": "Faha 130 taona",
      "note": null,
      "status": "published",
      "updatedAt": "2026-11-01T12:44:12.328Z"
    },
    {
      "slug": "atoa-randriamanantena-rodolph-faha-135-taona-2008",
      "name": "Atoa RANDRIAMANANTENA Rodolph",
      "roleLabel": "Filohan’ny komity fankalazana",
      "groupSlug": "komity",
      "yearsLabel": "Faha 135 taona · 2008",
      "note": null,
      "status": "published",
      "updatedAt": "2026-09-25T12:44:12.328Z"
    },
    {
      "slug": "atoa-ratefinjanahary-elie-faha-140-taona-2013",
      "name": "Atoa RATEFINJANAHARY Elie",
      "roleLabel": "Filohan’ny komity fankalazana",
      "groupSlug": "komity",
      "yearsLabel": "Faha 140 taona · 2013",
      "note": null,
      "status": "published",
      "updatedAt": "2026-08-19T12:44:12.328Z"
    },
    {
      "slug": "atoa-andriamiandra-miadanarivo-2013",
      "name": "Atoa ANDRIAMIANDRA Miadanarivo",
      "roleLabel": "Filohan’ny komity “20 – 17”: faha 20 taona naha-mpitandrina sy 17 taona niarahana nanompo ny Mpitandrina Hanitra",
      "groupSlug": "komity",
      "yearsLabel": "2013",
      "note": null,
      "status": "draft",
      "updatedAt": "2026-11-10T12:44:12.328Z"
    },
    {
      "slug": "atoa-rajerison-liva-2023",
      "name": "Atoa RAJERISON Liva",
      "roleLabel": "Filohan’ny komity fankalazana, Jobily volamena faha 150 taona",
      "groupSlug": "komity",
      "yearsLabel": "2023",
      "note": null,
      "status": "published",
      "updatedAt": "2026-10-04T12:44:12.328Z"
    },
    {
      "slug": "rakotonantoanina-1957",
      "name": "RAKOTONANTOANINA",
      "roleLabel": "Filoha",
      "groupSlug": "kristiana-tovolahy",
      "yearsLabel": "1957",
      "note": null,
      "status": "published",
      "updatedAt": "2026-08-28T12:44:12.328Z"
    },
    {
      "slug": "razafinarivo-1957",
      "name": "RAZAFINARIVO",
      "roleLabel": "Filoha lefitra",
      "groupSlug": "kristiana-tovolahy",
      "yearsLabel": "1957",
      "note": null,
      "status": "published",
      "updatedAt": "2026-11-19T12:44:12.328Z"
    },
    {
      "slug": "razafindrakoto-1957",
      "name": "RAZAFINDRAKOTO",
      "roleLabel": "Mpitantsoratra",
      "groupSlug": "kristiana-tovolahy",
      "yearsLabel": "1957",
      "note": null,
      "status": "published",
      "updatedAt": "2026-10-13T12:44:12.328Z"
    },
    {
      "slug": "rasoamanana-1957",
      "name": "RASOAMANANA",
      "roleLabel": "Mpitam-bola",
      "groupSlug": "kristiana-tovolahy",
      "yearsLabel": "1957",
      "note": null,
      "status": "published",
      "updatedAt": "2026-09-06T12:44:12.328Z"
    },
    {
      "slug": "rabary-1962",
      "name": "RABARY",
      "roleLabel": "Nandrafitra ny tafon’ny tilikambo",
      "groupSlug": "mpiasa",
      "yearsLabel": "1962",
      "note": null,
      "status": "published",
      "updatedAt": "2026-11-28T12:44:12.328Z"
    },
    {
      "slug": "aviazy-justin-2000",
      "name": "AVIAZY Justin",
      "roleLabel": "Mpiara-mivavaka · nanolotra ny soso-kevitra hanitarana ny fiangonana (hanitatra 8,50 m ny lavany)",
      "groupSlug": "mpiasa",
      "yearsLabel": "2000",
      "note": null,
      "status": "published",
      "updatedAt": "2026-10-22T12:44:12.328Z"
    },
    {
      "slug": "mr-lalason-2000",
      "name": "Mr LALASON",
      "roleLabel": "Mpiara-mivavaka · nantsoin’i Aviazy Justin niaraka tamin’ny mpanoratra mba handre ny soso-kevitra",
      "groupSlug": "mpiasa",
      "yearsLabel": "2000",
      "note": null,
      "status": "published",
      "updatedAt": "2026-09-15T12:44:12.328Z"
    },
    {
      "slug": "randriamparany-louis-2000",
      "name": "RANDRIAMPARANY Louis",
      "roleLabel": "Niantoka ny asa fanitarana ny fiangonana 30 m × 12 m",
      "groupSlug": "mpiasa",
      "yearsLabel": "2000",
      "note": null,
      "status": "published",
      "updatedAt": "2026-08-09T12:44:12.328Z"
    },
    {
      "slug": "ramalanjaona-solofo-2000",
      "name": "RAMALANJAONA Solofo",
      "roleLabel": "Niantoka ny asa rihana beton",
      "groupSlug": "mpiasa",
      "yearsLabel": "2000",
      "note": null,
      "status": "published",
      "updatedAt": "2026-10-31T12:44:12.328Z"
    },
    {
      "slug": "razafindratsimba-adrien-2008-2009",
      "name": "RAZAFINDRATSIMBA Adrien",
      "roleLabel": "Entreprise Dr RADO · nanao ny asa fankalazana ny faha 135 taona",
      "groupSlug": "mpiasa",
      "yearsLabel": "2008 – 2009",
      "note": null,
      "status": "draft",
      "updatedAt": "2026-09-24T12:44:12.328Z"
    },
    {
      "slug": "mr-andrianarimino-selisoa-spendler-2013",
      "name": "Mr ANDRIANARIMINO Selisoa Spendler",
      "roleLabel": "Maritrano ny charpente ferme metallique tafo “galvabac” (orinasa “Espace Metallique” nirinasan’ny mpirahalahy mpiara-mivavaka)",
      "groupSlug": "mpiasa",
      "yearsLabel": "2013",
      "note": null,
      "status": "published",
      "updatedAt": "2026-08-18T12:44:12.328Z"
    },
    {
      "slug": "ratovonirina-martin-mianadahy-2013",
      "name": "RATOVONIRINA Martin mianadahy",
      "roleLabel": "Solotenan’ny tompon-tany (taranak’Itpkl RAZAFINDRABE Justin) · nampindrana ny tany ho parking",
      "groupSlug": "mpiasa",
      "yearsLabel": "2013",
      "note": null,
      "status": "published",
      "updatedAt": "2026-11-09T12:44:12.328Z"
    },
    {
      "slug": "pst-razafimanantsoa-edmond-1995",
      "name": "Pst RAZAFIMANANTSOA Edmond",
      "roleLabel": "Mpampianatra teny amin’ny Kolejy Teolojika · naiditra teto nandritra ny 9 volana",
      "groupSlug": "mpitandrina-hafa",
      "yearsLabel": "1995",
      "note": null,
      "status": "published",
      "updatedAt": "2026-10-03T12:44:12.328Z"
    },
    {
      "slug": "pst-vavimaro-arlette-1995",
      "name": "Pst VAVIMARO Arlette",
      "roleLabel": "Vadin’i Edmond · gestionnaire teny amin’ny kolejy",
      "groupSlug": "mpitandrina-hafa",
      "yearsLabel": "1995",
      "note": null,
      "status": "published",
      "updatedAt": "2026-08-27T12:44:12.328Z"
    },
    {
      "slug": "mpitandrina-rabearivelo-lanto-aogositra-2017",
      "name": "Mpitandrina RABEARIVELO Lanto",
      "roleLabel": "“Delegue” napetraky ny Biraon’ny Synodamparitany",
      "groupSlug": "mpitandrina-hafa",
      "yearsLabel": "Aogositra 2017",
      "note": null,
      "status": "published",
      "updatedAt": "2026-11-18T12:44:12.328Z"
    },
    {
      "slug": "georges-rakotondrahasy-2016",
      "name": "Georges RAKOTONDRAHASY",
      "roleLabel": "Katekista · namorona ny FMK (18 septambra 2016)",
      "groupSlug": "mpitandrina-hafa",
      "yearsLabel": "2016",
      "note": null,
      "status": "published",
      "updatedAt": "2026-10-12T12:44:12.328Z"
    },
    {
      "slug": "ernest-razafindratsimba-2016",
      "name": "Ernest RAZAFINDRATSIMBA",
      "roleLabel": "Katekista · namorona ny FMK (18 septambra 2016)",
      "groupSlug": "mpitandrina-hafa",
      "yearsLabel": "2016",
      "note": null,
      "status": "published",
      "updatedAt": "2026-09-05T12:44:12.328Z"
    }
  ],
  "pastors": [
    {
      "name": "RAINIZAFIMANANA",
      "yearsLabel": "1873 – 1885",
      "startYear": 1873,
      "endYear": 1885,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-08-10T12:44:12.328Z"
    },
    {
      "name": "RAINISOAMODY",
      "yearsLabel": "1886 – 1888",
      "startYear": 1886,
      "endYear": 1888,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-11-01T12:44:12.328Z"
    },
    {
      "name": "RAINISOANALY",
      "yearsLabel": "1889 – 1900",
      "startYear": 1889,
      "endYear": 1900,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-09-25T12:44:12.328Z"
    },
    {
      "name": "RAINIZANAMANGA",
      "yearsLabel": "1901 – 1940",
      "startYear": 1901,
      "endYear": 1940,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-08-19T12:44:12.328Z"
    },
    {
      "name": "RAMAMONJISOA",
      "yearsLabel": "1945 – 1947",
      "startYear": 1945,
      "endYear": 1947,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-11-10T12:44:12.328Z"
    },
    {
      "name": "RAZAFINDRAKOTO Alphonse",
      "yearsLabel": "1949 – 1986",
      "startYear": 1949,
      "endYear": 1986,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-10-04T12:44:12.328Z"
    },
    {
      "name": "RAJOMALAHY Joseph",
      "yearsLabel": "1987 – 1989",
      "startYear": 1987,
      "endYear": 1989,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-08-28T12:44:12.328Z"
    },
    {
      "name": "RASOLOMANANA Jafetra",
      "yearsLabel": "1990 – 1995",
      "startYear": 1990,
      "endYear": 1995,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-11-19T12:44:12.328Z"
    },
    {
      "name": "RANDRIANOELINA Hanitra",
      "yearsLabel": "1996 – 2017",
      "startYear": 1996,
      "endYear": 2017,
      "isCurrent": false,
      "status": "published",
      "updatedAt": "2026-10-13T12:44:12.328Z"
    },
    {
      "name": "RAZAFIARIZAKA Roland",
      "yearsLabel": "2017 – …",
      "startYear": 2017,
      "endYear": null,
      "isCurrent": true,
      "status": "published",
      "updatedAt": "2026-09-06T12:44:12.328Z"
    }
  ],
  "fiainana": [
    {
      "label": "Fanjakan’Andrianampoinimerina",
      "categorySlug": "tanana",
      "text": "Nonina tany amin’ny tànana iray tany avaratr’Ivato ny mponina teo Antanetibe. Nisy tsy fifanarahana nitarika ady tamin’ny tànana nifanila taminy. Nampanao “filokana” ny mpanjaka, ary ny tànana nisy ny mponina teto no nafindra: “Mitadiava tanety malalaka.” Dia lasa Antanetibe ny tànana.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-09-25T12:44:12.328Z"
    },
    {
      "label": "1790–1800",
      "categorySlug": "tanana",
      "text": "Tonga teto ny mponina: tokony ho 80 lahy hombam-bady aman-janaka. Nanorina ny tànana izy ireo ary nanao hadivory 2 m eo ho eo ny halaliny ho fiarovana. Voaodidina tamboho tovom-peta ny trano ivelany: 10 ireo tamboho, ary ny lehibe indrindra dia “Tamboho be”. Faha-5 na faha-6 ny taranaka tratr’ny 2023. Mbola nahita ampahany betsaka tamin’io hadivory io ny mponina tamin’ny 1950–1970; eo amin’ny 1 m amin’ny zoron’ny fiangonana avaratra andrefana amin’izao fotoana izao no misy azy.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-19T12:44:12.328Z"
    },
    {
      "label": "Talohan’ny Kristianisma",
      "categorySlug": "finoana",
      "text": "Fanompoan-tsampy sy fanompoana razana no niainan’ny olona teto Antanetibe, ho fiarovantena sy ho entina miady eo amin’ny fiarahamonina. Na efa tonga aza ny fivavahana kristiana, maro no nanao fitan-droa eo amin’ny finoana, ary nisy ny famonosan-damba ny razana amin’ny fomba “Kristiana”.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-11-10T12:44:12.328Z"
    },
    {
      "label": "1829",
      "categorySlug": "finoana",
      "text": "Tonga teo amin’ny fanjakan’i Ranavalona II. Nalalaka ny fivavahana Kristiana. Revo tamin’ny fanorenana fiangonana ny vahoaka: ny hijoron’ny trano fiangonana no naha-dodona azy, mihoatra noho ny finoana. Tonga tamin’ny “Rebikondry” fa satria nadika ho fankatoavana ny mpanjaka ny fanorenana fiangonana.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-04T12:44:12.328Z"
    },
    {
      "label": "1865",
      "categorySlug": "finoana",
      "text": "Nivondrona niara-nivavaka teny Andranoro ny vahoaka Kristiana teto Antehiroka. Dia mba lasa teny ny mpivavaka teto Antanetibe.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-28T12:44:12.328Z"
    },
    {
      "label": "1869",
      "categorySlug": "finoana",
      "text": "Nanorina fiangonana Ambohidroa Antehiroka ary Ambatolampy Antehiroka.",
      "personSlugs": [],
      "status": "draft",
      "updatedAt": "2026-11-19T12:44:12.328Z"
    },
    {
      "label": "1873",
      "categorySlug": "finoana",
      "text": "Nanorina fiangonana koa Ambohijanahary, Ankadindravola, Ambohinambo, Ivato ary Ambohibao. Tao ampovoan-tànana no nanorina ny fiangonana ny Kristiana Antanetibe.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-13T12:44:12.328Z"
    },
    {
      "label": "1930",
      "categorySlug": "fiainam-piangonana",
      "text": "Ny London Missionary Society (LMS) no niahy ny fiangonana, tao amin’ny Distrikan’Amparibe (hita taratasy koa tao amin’ny Distrik’Ambohidratrimo). Sahirana ara-bola, ka nantsoina hoe “Tsy mahavelon-tena”. Raikitra ny hividy “harmonia” avy any Isoraka, ary tovolahy maro nifandimby nitondra azy hatreto Antanetibe. Avy amin’i Antanetibe, Maibahoaka, Ambohitravao–Imerinafovoany, Mandrosoa ary fianakaviana vitsivitsy avy any Ambohibao ny Kristiana teto.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-09-06T12:44:12.328Z"
    },
    {
      "label": "1935",
      "categorySlug": "fiainam-piangonana",
      "text": "Nivava (tritra) ilay trano fiangonana tovom-peta kely, ka hoy ny misionera: “Aleo hakatona ity fiangonana ity fa sao mandratra olona eo! Entano ny olona ho eny Ambohibao na Ambohinambo!” Nantsoina hoe “Faralahy” tao amin’ny Distrikan’Amparibe ny fiangonana noho ny “Tsy mahavelon-tena”. Hoy ny Raiamandreny: “Tsy misy fiangonana Antanetibe hakatona raha mbola sitrapon’Andriamanitra ny hijoroany.” Navela hisokatra ihany, ary ny Raiamandreny vitsivitsy nanan-katao no nameno ny adidy samihafa. Trano vadim-piangonana: trano tsotsotra izay misy rihana, saingy tsy misy tokontany; ny Mpitandrina RAMAMONJISOA ihany no mba nitoetra tao.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-11-28T12:44:12.328Z"
    },
    {
      "label": "1949",
      "categorySlug": "mpitandrina",
      "text": "Teny an-taniketsa no nifankahita ny Raiamandreny Rakotomanga sy ny tovolahy vao herotrerony. Ny Mpitandrina RAZAFINDRAKOTO Alphonse no nitandrina an’Antanetibe, niantomboka ny taona 1949. Niasa sy nampianatra tany Antanetibe Anativolo (Ambatomanoina) izy talohan’izay, ary nahavita ny fianarany ho Pasitera teny Ambohidratrimo. Ny Raiamandreny Rakotomanga no nanolotra azy ho an’ny distrika, satria tia fambolena izy ka afaka mameno ny tsy vitan’ny fiangonana eo amin’ny fivelomany.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-22T12:44:12.328Z"
    },
    {
      "label": "1955",
      "categorySlug": "tanana",
      "text": "Nofaritan’ny tafika frantsay ny 14 ha eo ho eo. Namaritra ny Paositra sy ny Fifandraisan-davitra koa eo ho eo amin’ny 12 ha, ny ASECNA 8 ha ary ny Cercle sportif club militaire 4 ha.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-09-15T12:44:12.328Z"
    },
    {
      "label": "1956",
      "categorySlug": "fiainam-piangonana",
      "text": "Nifindra teo Antanetibe ny “emetteurs” an’ny Radio Antananarivo sy ireo ampiasain’ny Paositra. Nisy mpiasa ombam-bady aman-janaka nanampy isa ny mpivavaka teto, ary nitondra herijika teo amin’ny fiainam-piangonana izany.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-09T12:44:12.328Z"
    },
    {
      "label": "1963–1964",
      "categorySlug": "fiainam-piangonana",
      "text": "Lasa teny Fenoarivo ny emetteurs an’ny Radio sy ny Paositra, ary niaraka tamin’izany ny mpiasa nivavaka teto: somary nangatsika ny fiainan’ny fiangonana. Nodimandry ny Raiamandreny Rakotomanga ny taona 1964.",
      "personSlugs": [
        "rakotomanga-i-1886-1964"
      ],
      "status": "published",
      "updatedAt": "2026-10-31T12:44:12.328Z"
    },
    {
      "label": "1965",
      "categorySlug": "fiainam-piangonana",
      "text": "Nisy olona nitarika isan-tanàna teo amin’ny Fiangonana sy Sampana: Antanetibe, Maibahoaka, Mandrosoa, Ambohitravao ary Ambohibao. Ny trano vadim-piangonana nipetrahan’ny Mpitandrina RAMAMONJISOA dia namidy izy tamin’ny taona 1965.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-09-24T12:44:12.328Z"
    },
    {
      "label": "1973",
      "categorySlug": "fiainam-piangonana",
      "text": "Fankalazana “Jobily faha 100 taona”, notarihin’ny Mpitandrina RAZAFINDRAKOTO Alphonse. Io no fankalazana taon-jobily voalohany nataon’ny Fiangonana, efa FJKM ny fiangonana teto.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-18T12:44:12.328Z"
    },
    {
      "label": "1986",
      "categorySlug": "mpitandrina",
      "text": "Nodimandry ny Mpitandrina RAZAFINDRAKOTO Alphonse (1915 – 1986). Isaorana ny Tompo ny nanomezany ny mpanompony 38 taona ho nitarika ny fiangonana Antanetibe.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-11-09T12:44:12.328Z"
    },
    {
      "label": "1987–1988",
      "categorySlug": "mpitandrina",
      "text": "Napetraky ny SP teto ny Mpitandrina RAJOMALAHY Joseph. Nankalaza ny faha 115 taona ny fiangonana ny taona 1988, ary nanao takela-bato ho fahatsiarovana an’i Razafindrakoto Alphonse.",
      "personSlugs": [],
      "status": "draft",
      "updatedAt": "2026-10-03T12:44:12.328Z"
    },
    {
      "label": "1989",
      "categorySlug": "mpitandrina",
      "text": "Nataon’ny Synodam-paritany ny “latsa-batom-pitokisana”, ka nifampitso-drano ny Fiangonana sy ny mpitandrina. Nanao tolo-kevitra ny mpihevi-draharaha mba hisy mpitandrina avy amin’ny kolejy teolojika.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-27T12:44:12.328Z"
    },
    {
      "label": "1990–1994",
      "categorySlug": "mpitandrina",
      "text": "Notendren’ny Synodam-paritany ho mpitandrina nitondra an’Antanetibe i RASOLOMANANA Jafetra Tiana Andrianavalona. Teto no nanokanana azy ho mpitandrina ny 1 oktobra 1994, ary teto koa no nohamasinina ny tokatranon’izy mivady. Tamin’ny 1993 dia nankalaza ny faha 120 taona ny fiangonana, ary izy no nitarika izany.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-11-18T12:44:12.328Z"
    },
    {
      "label": "1995",
      "categorySlug": "fiainam-piangonana",
      "text": "Nandalo lalan-tsarotra ny fiangonana: nisara-bazana noho ny hevitra tsy mitovy, ary naharitra volana maro ny “korontana”. Nanendry an’i Pst RAZAFIMANANTSOA Edmond sy Pst VAVIMARO Arlette ny Synodam-paritany; nandritra ny 9 volana no niasan’izy mivady teto.",
      "personSlugs": [
        "pst-razafimanantsoa-edmond-1995",
        "pst-vavimaro-arlette-1995"
      ],
      "status": "published",
      "updatedAt": "2026-10-12T12:44:12.328Z"
    },
    {
      "label": "1996",
      "categorySlug": "mpitandrina",
      "text": "Napetraky ny SPA 10 ny Mpitandrina RANDRIANOELINA Hanitra mivady, ary nandamina ny olana teto.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-09-05T12:44:12.328Z"
    },
    {
      "label": "1997",
      "categorySlug": "fiainam-piangonana",
      "text": "Nitombo isa ny mpivavaka: nisy fianakaviana mpiasan’ny Paositra sy Telma nipetraka tamin’ny “cités” vaovao, ary nifidy ny fiangonana Antanetibe koa ny mpiasan’ny orinasa manodidina.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-11-27T12:44:12.328Z"
    },
    {
      "label": "2000",
      "categorySlug": "fiainam-piangonana",
      "text": "Nitondra ny anarana “Antanetibe Fitiavana” ny fiangonana Antanetibe.",
      "personSlugs": [
        "aviazy-justin-2000",
        "mr-lalason-2000",
        "randriamparany-louis-2000",
        "ramalanjaona-solofo-2000"
      ],
      "status": "published",
      "updatedAt": "2026-10-21T12:44:12.328Z"
    },
    {
      "label": "2013",
      "categorySlug": "mpitandrina",
      "text": "“20 – 17”: nanomezana voninahitra an’Andriamanitra noho ny faha 20 taona naha-mpitandrina sy ny 17 taona niarahana nanompo ny Tompo ny FJKM Antanetibe sy ny Mpitandrina RANDRIANOELINA Hanitra mianakavy. Jobily faha 140 taona (1873–2013). Manana toerany teto amin’ny fiangonana Antanetibe ny fampianarana sy ny fihofanana: ny mpitandrina, ny zoky am-panahy, ny mpampianatra teny amin’ny Kolejy teolojika Ivato, ny Birao SP ary na dia ny mpiandraikitra Foibe aza dia nizara fampianarana sy fihofanana isan-karazany teto, ary zary tarazo teo amin’ny fiainan’ny fiangonana izany. Mandray anjara amin’ny fampihofanana sy fampianarana samihafa koa ny sampana: “Ny vahoaka miasa dia ny vahoaka voky ny hanim-panahy sahaza azy.”",
      "personSlugs": [
        "atoa-ratefinjanahary-elie-faha-140-taona-2013",
        "atoa-andriamiandra-miadanarivo-2013",
        "mr-andrianarimino-selisoa-spendler-2013",
        "ratovonirina-martin-mianadahy-2013"
      ],
      "status": "published",
      "updatedAt": "2026-09-14T12:44:12.328Z"
    },
    {
      "label": "2017",
      "categorySlug": "mpitandrina",
      "text": "Aogositra: niantso fivoriam-be tsy ara-potoana ho an’ny mpihevi-draharaha ary napetraky ny Biraon’ny Synodamparitany ho “delegue” ny Mpitandrina RABEARIVELO Lanto. Novambra: napetraka ny Mpitandrina RAZAFIARIZAKA Roland; lany tamin’ny vato 97% ny fiarahan’ny fiangonana taminy taty aoriana. Ny Mpitandrina RANDRIANOELINA Hanitra mivady kosa dia nafindra tany amin’ny FJKM Imeritsiafindra; tsy nisy olana hita teo aminy sy ny fiangonana Antanetibe.\nAsa Fitoriana Filazantsara (AFF): “Vontosy Filazantsara ny Nosy Madagasikara”: tsy teny faneva fotsiny fa baikon’ny Tompo ny “mitoria filazantsara amin’ny olom-belona rehetra”. Ny kristiana rehetra no ao amin’ny AFF, ary misy fiofanana isaky ny Talata hariva mba hanan’ny kristiana ny fahaiza-manao: TM anatiny, TM ivelany, TM an-kalamanjana sns.",
      "personSlugs": [
        "mpitandrina-rabearivelo-lanto-aogositra-2017"
      ],
      "status": "published",
      "updatedAt": "2026-08-08T12:44:12.328Z"
    },
    {
      "label": "2020–2022",
      "categorySlug": "fiainam-piangonana",
      "text": "Nihatoan’ny asa ny taona 2020 noho ny COVID-19. Ny 30 oktobra 2022 no nankalazana ny faha-5 taona nijoroan’ny FMK, noho ny valan’aretina ka nihidy matetika ny fiangonana.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-30T12:44:12.328Z"
    },
    {
      "label": "2023",
      "categorySlug": "fiainam-piangonana",
      "text": "Taonjobily faha 150 taonan’ny Fiangonana eto Antanetibe Fitiavana (1873–2023). Nofaranana ny 17 desambra 2023 ny taom-pankalazana, araka ny teny faneva II Tantara 7:16.",
      "personSlugs": [
        "razafindrakoto-jean-robert-taonjobily-faha-150-2023",
        "atoa-rajerison-liva-2023"
      ],
      "status": "published",
      "updatedAt": "2026-09-23T12:44:12.328Z"
    }
  ],
  "fiangonana": [
    {
      "label": "1865",
      "categorySlug": null,
      "text": "Teny Andranoro ny vahoaka Kristiana teto Antehiroka no nivondrona niaranivavaka. Dia mba lasa teny ny mpivavaka teto Antanetibe.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-28T12:44:12.328Z"
    },
    {
      "label": "1869",
      "categorySlug": null,
      "text": "Nanorina fiangonana Ambohidroa Antehiroka, dia nanorina koa Ambatolampy Antehiroka.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-11-19T12:44:12.328Z"
    },
    {
      "label": "1873",
      "categorySlug": "s0",
      "text": "Tao ampovoan-tànana no nanorina ny fiangonana ny Kristiana Antanetibe. Trano natao tamin’ny takelaka zozoro nohamafisina, tafo herana. Tsihy rindra no nipetrahana, tsy mbola nisy dabilio. Nijanona ho zozoro nandritra ny 30 taona eo ho eo izy: tsy mateza ny takelaka fa soloina rehefa 3 na 4 taona. Tovompeta no nanaovana ny polipitra sy ny alitara.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-13T12:44:12.328Z"
    },
    {
      "label": "1900",
      "categorySlug": "s0",
      "text": "Nosoloina hazo boribory (bois rond) ny takelaka zozoro.",
      "personSlugs": [],
      "status": "draft",
      "updatedAt": "2026-09-06T12:44:12.328Z"
    },
    {
      "label": "1920",
      "categorySlug": "s1",
      "text": "Nanome tany hanorenana fiangonana Rakotomanga I, dia ity misy ny fiangonana amin’izao fotoana izao ity. Misy taratasy ny amin’ny nanolorany ity tany ity any amin’ny firaketana, ary izy no mpitantsoratry ny fiangonana nandritra ny taona maro. Ny refiny: 15 m lavany × 7 m ny sakany; tapenaka tovompeta sy biriky tany; dabilio laharana 2, 2 m ny iray.",
      "personSlugs": [
        "rakotomanga-i-1886-1964"
      ],
      "status": "published",
      "updatedAt": "2026-11-28T12:44:12.328Z"
    },
    {
      "label": "1930",
      "categorySlug": "s1",
      "text": "Tafo bozaka ny fiangonana tany am-boalohany; rehefa natao sekoly ny fiangonana katolika Imerinafovoany, dia novidian’ny fiangonana Antanetibe ny tafo tanimanga tao. Ny polipitra sy ny alitara koa dia novidin’Antanetibe tamin’ny teny Ambodimita izay nanavao ny azy. Raikitra fa hividy “harmonia” teny amin’i Rajaofetra (Isoraka) ho zava-maneno amin’ny fanompoam-pivavahana: tovolahy maro nifandimby nitondra azy hatreto Antanetibe, ary mbola ao izy io, saingy ilàna fanamboarana. Ny London Missionary Society (LMS) no niahy ny fiangonana. Sahirana ara-bola izy, ka nantsoina hoe “Tsy mahavelon-tena”.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-22T12:44:12.328Z"
    },
    {
      "label": "1935",
      "categorySlug": "s1",
      "text": "Nivava (tritra) ilay trano fiangonana tovom-peta kely, ka hoy ny misionera: “Aleo hakatona ity fiangonana ity fa sao mandratra olona eo! Entano ny olona ho eny Ambohibao na Ambohinambo!” Hoy ny Raiamandreny: “Tsy misy fiangonana Antanetibe hakatona izany raha mbola sitrapon’Andriamanitra ny hijoroany.” Navela hisokatra ihany izy.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-09-15T12:44:12.328Z"
    },
    {
      "label": "1949",
      "categorySlug": "s1",
      "text": "Ny Mpitandrina RAZAFINDRAKOTO Alphonse no nitandrina an’Antanetibe niantomboka ny taona 1949, ary nitondra azy 38 taona.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-09T12:44:12.328Z"
    },
    {
      "label": "1956",
      "categorySlug": "s1",
      "text": "Nifindra teo Antanetibe ny emetteurs an’ny Radio Antananarivo sy ny Paositra. Nisy mpiasa ombam-bady aman-janaka nanampy isa ny mpivavaka, ka tsy omby intsony ilay trano kely.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-31T12:44:12.328Z"
    },
    {
      "label": "1957",
      "categorySlug": "s2",
      "text": "Raikitra fa hanorina trano lehibe: 20 m lavany, 12 m sakany. Ny Raiamandreny Rakotomanga, maçon nanana traikefa, no nanao ny maritrano.",
      "personSlugs": [
        "rakotomanga-i-1886-1964",
        "rakotonantoanina-1957",
        "razafinarivo-1957",
        "razafindrakoto-1957",
        "rasoamanana-1957"
      ],
      "status": "published",
      "updatedAt": "2026-09-24T12:44:12.328Z"
    },
    {
      "label": "1960",
      "categorySlug": "s2",
      "text": "Vita ny fanafoana ny trano. Nanao ny fandalorana sy ny “dallage”, ary rafitra ny fananganana ny tilikambo, hametrahana ny lakolosy.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-18T12:44:12.328Z"
    },
    {
      "label": "1962",
      "categorySlug": "s3",
      "text": "Tafatsangana ny tilikambo. Teo amin’ny fototry ny fandribaratra dia nasiana sarina voromailala nitondra ravina oliva (Gen 8:11). Nijanona kely ny asa rehefa tonga teo, fa naka hery vaovao tao amin’ny Tompo hahazoana manohy. Olona manampahaizana manokana amin’ny fanaovana tilikambo no nanafo (Rabary no nandrafitra ny tafon’ny tilikambo), ary nasiana “girouette” misy “J.K” samy vy matevina.",
      "personSlugs": [
        "rabary-1962"
      ],
      "status": "published",
      "updatedAt": "2026-11-09T12:44:12.328Z"
    },
    {
      "label": "1970",
      "categorySlug": "s3",
      "text": "Nanohy ny fanatsarana ny atiny sy ny ivelan’ny fiangonana: valitafo, loko, fanampiana dabilio, ary ny alitara sy polipitra nalain-tahaka tamin’ny fiangonana Ankadifotsy.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-03T12:44:12.328Z"
    },
    {
      "label": "1973",
      "categorySlug": "s3",
      "text": "Fankalazana “Jobily faha 100 taona”, notarihin’ny Mpitandrina RAZAFINDRAKOTO Alphonse.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-27T12:44:12.328Z"
    },
    {
      "label": "1987",
      "categorySlug": "s3",
      "text": "Napetraky ny SP teto ny Mpitandrina RAJOMALAHY Joseph. Nanova ny endriky ny polipitra ho roa izy, nasiana arcades sy hazo fijaliana nohazavaina jiro avy ao anatiny.",
      "personSlugs": [],
      "status": "draft",
      "updatedAt": "2026-11-18T12:44:12.328Z"
    },
    {
      "label": "1990",
      "categorySlug": "s3",
      "text": "Notendren’ny Synodam-paritany ho mpitandrina nitondra an’Antanetibe i RASOLOMANANA Jafetra Tiana Andrianavalona. Tamin’ny 1993 dia nankalaza ny faha 120 taona ny fiangonana.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-10-12T12:44:12.328Z"
    },
    {
      "label": "2000",
      "categorySlug": "s4",
      "text": "Nitondra ny anarana “Antanetibe Fitiavana” ny fiangonana. Arodana ny tilikambo ary nitombo 8,5 m eo ho eo ny lavan’ny fiangonana: 30 m × 12 m. Notokanana ny 10 jona 2000.",
      "personSlugs": [
        "aviazy-justin-2000",
        "mr-lalason-2000",
        "randriamparany-louis-2000",
        "ramalanjaona-solofo-2000"
      ],
      "status": "published",
      "updatedAt": "2026-09-05T12:44:12.328Z"
    },
    {
      "label": "2008–2009",
      "categorySlug": "s4",
      "text": "Nankalaza ny faha 135 taona: trano fisainana, trano fivoahana, polipitra sy alitara, tilikambo, tranon’ny sacristain, ary fanatsarana ny trano vadim-piangonana R+2. Nitokana ny 27 desambra 2009.",
      "personSlugs": [
        "atoa-randriamanantena-rodolph-faha-135-taona-2008",
        "razafindratsimba-adrien-2008-2009"
      ],
      "status": "published",
      "updatedAt": "2026-11-27T12:44:12.328Z"
    },
    {
      "label": "2013",
      "categorySlug": "s5",
      "text": "Jobily faha 140 taona. Ny tany teo avaratry ny fiangonana dia nindramina natao parking. Nihoatra ny vidin’ny tany ny vola voangona, ka natao trano fanitarana (R+1). Nitondra ny anjarany avy ny tsirairay: 5 000 ar, 20 000, 100 000, 200 000 na 1 000 000 ar, tamin’ny karatra endrika biriky. “20 – 17”: nanomezana voninahitra an’Andriamanitra noho ny faha 20 taona naha-mpitandrina sy ny 17 taona niarahana nanompo ny Tompo ny FJKM Antanetibe sy ny Mpitandrina RANDRIANOELINA Hanitra mianakavy.",
      "personSlugs": [
        "atoa-ratefinjanahary-elie-faha-140-taona-2013",
        "atoa-andriamiandra-miadanarivo-2013",
        "mr-andrianarimino-selisoa-spendler-2013",
        "ratovonirina-martin-mianadahy-2013"
      ],
      "status": "published",
      "updatedAt": "2026-10-21T12:44:12.328Z"
    },
    {
      "label": "2017",
      "categorySlug": "s5",
      "text": "Aogositra: napetraky ny Biraon’ny Synodamparitany ho “delegue” ny Mpitandrina RABEARIVELO Lanto. Novambra: napetraka ny Mpitandrina RAZAFIARIZAKA Roland, ary lany tamin’ny vato 97% ny fiarahan’ny fiangonana taminy taty aoriana.",
      "personSlugs": [
        "mpitandrina-rabearivelo-lanto-aogositra-2017"
      ],
      "status": "published",
      "updatedAt": "2026-09-14T12:44:12.328Z"
    },
    {
      "label": "2020",
      "categorySlug": "s5",
      "text": "Nihatoan’ny asa ny taona 2020 noho ny COVID-19.",
      "personSlugs": [],
      "status": "published",
      "updatedAt": "2026-08-08T12:44:12.328Z"
    },
    {
      "label": "2023",
      "categorySlug": "s5",
      "text": "Feno 150 taona ny FJKM Antanetibe Fitiavana. Vita ny trano malalaka tsangambato faha 150 taona, ary nofaranana ny 17 desambra 2023 ny taom-pankalazana.",
      "personSlugs": [
        "razafindrakoto-jean-robert-taonjobily-faha-150-2023",
        "atoa-rajerison-liva-2023"
      ],
      "status": "published",
      "updatedAt": "2026-10-30T12:44:12.328Z"
    }
  ],
  "departments": [
    {
      "slug": "sa",
      "code": "SA",
      "name": "Sekoly Alahady",
      "title": "Sekoly Alahady",
      "foundedYear": 1877,
      "foundedText": "1877, notontosain’ny mpitandrina tamin’izany",
      "info": "Ankizy 400 mahery kely amin’ny 2023, ary mpampianatra 24. Nankalaza ny faha 135 taona tamin’ny 2012.",
      "verses": [
        {
          "text": "Mampahery antsika rehetra mba hafana fo amin’ny asan’i Tompontsika amin’izao taon-jobily izao, ary hitory hatrany ny filazantsara amin’ny olombelona rehetra.",
          "ref": "Lioka 15:15"
        }
      ],
      "status": "published",
      "updatedAt": "2026-10-23T12:44:12.328Z"
    },
    {
      "slug": "dorkasy",
      "code": "Dorkasy",
      "name": "Sampana vehivavy",
      "title": "Dorkasy, sampana vehivavy",
      "foundedYear": 1937,
      "foundedText": "1937",
      "info": "Mpikambana 65 mirahavavy. Manampy ny sahirana isan-taona.",
      "verses": [
        {
          "text": "Ho taon-jobily hanamarika ny fiangonana sy ny Kristiana manontolo, na ara-panahy, na arak’asa."
        }
      ],
      "status": "published",
      "updatedAt": "2026-09-16T12:44:12.328Z"
    },
    {
      "slug": "stk",
      "code": "STK",
      "name": "Sampana Tanora Kristiana",
      "title": "Sampana Tanora Kristiana",
      "foundedYear": 1951,
      "foundedText": "1951",
      "info": "Niorina tamin’ny 1951 tamin’ny alalan’Itompokolahy RAZAFIMIHETRA Hippolite.",
      "verses": [],
      "status": "published",
      "updatedAt": "2026-08-10T12:44:12.328Z"
    },
    {
      "slug": "feon-ny-famonjena",
      "code": "Feon’ny Famonjena",
      "name": "Zanatsampana",
      "title": "Feon’ny Famonjena",
      "foundedYear": 1984,
      "foundedText": "Alahady 11 Jona 1984",
      "info": "Niorina ny 11 Jona 1984. Manodidina 35 mianadahy mianaka ny mpikambana.",
      "verses": [
        {
          "text": "Isaorana Andriamanitra Tsitoha, ny Mpitandrina, ny Filoha sy ny komitin’ny jobily ary ny sampana rehetra sy ny Kristiana manontolo. Mahereza, aza reraka! “Mba hahafantatra izany ny taranaka ho avy, dia ny zaza mbola hateraka ka hitsangana hitory izany amin’ny zanany kosa.”",
          "ref": "Salamo 78:6"
        }
      ],
      "status": "published",
      "updatedAt": "2026-11-01T12:44:12.328Z"
    },
    {
      "slug": "slk",
      "code": "SLK",
      "name": null,
      "title": "SLK",
      "foundedYear": 1997,
      "foundedText": "24 Oktobra 1997",
      "info": "Niorina ny 24 Oktobra 1997. Manodidina 52 ny mpikambana ankehitriny.",
      "verses": [
        {
          "text": "Miorena tsara, aza miova, ary mahefà be mandrakariva amin’ny asan’ny Tompo.",
          "ref": "I Kor 15:58"
        }
      ],
      "status": "published",
      "updatedAt": "2026-09-25T12:44:12.328Z"
    },
    {
      "slug": "safif",
      "code": "SAFIF",
      "name": "Sampana Fifohazana",
      "title": "Sampana Fifohazana",
      "foundedYear": 1997,
      "foundedText": "1997",
      "info": "Mpikambana 102 sy mpiandry 32. Nanorina fiangonana Ambatolahy tany Melaky.",
      "verses": [
        {
          "text": "Koa aza menatra ny ho vavolombelon’ny Tompontsika, na ahy mpifatony ianao; fa aoka ianao ho mpiombona ny fahoriana noho ny filazantsara araka ny herin’Andriamanitra, Izay namonjy antsika sy niantso antsika tamin’ny fiantsoana masina, tsy araka ny asantsika, fa araka ny fikasany sy ny fahasoavany izay nomena antsika tao amin’i Kristy Jesoa hatry ny fony fahagola.",
          "ref": "II Tim 1:8-9"
        }
      ],
      "status": "published",
      "updatedAt": "2026-08-19T12:44:12.328Z"
    },
    {
      "slug": "sampati",
      "code": "SAMPATI",
      "name": "Tily sy Mpanazava",
      "title": "Tily sy Mpanazava",
      "foundedYear": 1997,
      "foundedText": "1997, notokanana ny 25 Mey 1997",
      "info": "Notokanana ny 25 Mey 1997, “Fivondronana Oliva” laharana 146. Ankizy beazina eo amin’ny 80.",
      "verses": [
        {
          "text": "Mandehana amin’izao herinao izao, aza menatra ny ho vavolombelon’i Jesoa Kristy.",
          "ref": "Mpitsara 6:14 ; II Tim 1:8a"
        }
      ],
      "status": "published",
      "updatedAt": "2026-11-10T12:44:12.328Z"
    },
    {
      "slug": "vfl",
      "code": "VFL",
      "name": null,
      "title": "VFL",
      "foundedYear": 1999,
      "foundedText": "23 Mey 1999",
      "info": "Niorina ny 23 Mey 1999. Mpikambana 53.",
      "verses": [
        {
          "text": "Ho taona zina ny taon-jobily. Ho taonam-pifankatiavan’ny Kristiana.",
          "ref": "I Kor 15:58"
        }
      ],
      "status": "published",
      "updatedAt": "2026-10-04T12:44:12.328Z"
    },
    {
      "slug": "svm-rf",
      "code": "SVM/RF",
      "name": "Sampana Vokovokomanga",
      "title": "Sampana Vokovokomanga",
      "foundedYear": 2001,
      "foundedText": "2001",
      "info": "Mpikambana eo amin’ny 60. Nanangana ny ivon-toerana fihainoana HYSOPA tamin’ny 2023.",
      "verses": [
        {
          "text": "Ho taon-jobily hitondra fanafahana ho an’ny Kristiana voafatotra rehetra. “Koa raha ny Zanaka no hahafaka anareo, dia ho afaka tokoa ianareo.”",
          "ref": "Jaona 8:36"
        }
      ],
      "status": "published",
      "updatedAt": "2026-08-28T12:44:12.328Z"
    },
    {
      "slug": "taniketsa",
      "code": "Taniketsa",
      "name": "Zanatsampana",
      "title": "Zanatsampana Taniketsa",
      "foundedYear": 2008,
      "foundedText": "12 Martsa 2008",
      "info": "Niorina ny 12 Martsa 2008. Nankalaza ny faha 15 taona ny 26 Martsa 2023.",
      "verses": [],
      "status": "published",
      "updatedAt": "2026-11-19T12:44:12.328Z"
    },
    {
      "slug": "vas",
      "code": "VAS",
      "name": "Vaomiera Asa Sosialy",
      "title": "Vaomiera Asa Sosialy",
      "foundedYear": 2014,
      "foundedText": "16 Febroary 2014",
      "info": "Niorina ny 16 Febroary 2014 hanampy ireo mila vonjy. Mpikambana 35.",
      "verses": [],
      "status": "published",
      "updatedAt": "2026-10-13T12:44:12.328Z"
    },
    {
      "slug": "fmk",
      "code": "FMK",
      "name": "Mpitoriteny sy Katekista",
      "title": "Fikambanan’ny Mpitoriteny sy Katekista",
      "foundedYear": 2016,
      "foundedText": "18 Septambra 2016",
      "info": "Niorina ny 18 Septambra 2016 nataon’ny Pasteur Hanitra sy ny katekista.",
      "verses": [
        {
          "text": "Misaotra an’Andriamanitra isika rehetra fa mbola velon’aina nahatratra izao taona faha-150 izao. Ny tsangambato dia toriteny velona ho antsika sy tantara mipetraka ho an’ny taranaka."
        }
      ],
      "status": "published",
      "updatedAt": "2026-09-06T12:44:12.328Z"
    }
  ],
  "jubilees": [
    {
      "n": 100,
      "title": "Jobily faha 100 taona",
      "whenLabel": "1973",
      "leadText": "Fankalazana “Jobily faha 100 taona”, notarihin’ny Mpitandrina RAZAFINDRAKOTO Alphonse.",
      "facts": [
        "Io no fankalazana taon-jobily voalohany nataon’ny Fiangonana.",
        "Tsy dia mbola fiainan’ny fiangonana LMS ireny fankalazana tsingerin-taona ireny; efa FJKM ny Fiangonana teto tamin’izay."
      ],
      "status": "published",
      "updatedAt": "2026-09-16T12:44:12.328Z"
    },
    {
      "n": 115,
      "title": "Faha 115 taona",
      "whenLabel": "1988",
      "leadText": "Nankalaza ny faha 115 taona ny Mpitandrina RAJOMALAHY Joseph sy ny fiangonana ny taona 1988.",
      "facts": [
        "Nanao takela-bato ho voninahitr’Andriamanitra sy fahatsiarovana ny mpanompony, RAZAFINDRAKOTO Alphonse, nitondra an’Antanetibe 38 taona (1948–1986)."
      ],
      "status": "published",
      "updatedAt": "2026-08-10T12:44:12.328Z"
    },
    {
      "n": 120,
      "title": "Faha 120 taona",
      "whenLabel": "1993",
      "leadText": "Nankalaza ny faha 120 taona ny fiangonana, ary ny Mpitandrina RASOLOMANANA Jafetra no nitarika izany taom-pankalazana izany.",
      "facts": [],
      "status": "published",
      "updatedAt": "2026-11-01T12:44:12.328Z"
    },
    {
      "n": 130,
      "title": "Faha 130 taona",
      "whenLabel": null,
      "leadText": "Taon-jobily faha 130, notarihan’ny komity fankalazana.",
      "facts": [],
      "status": "published",
      "updatedAt": "2026-09-25T12:44:12.328Z"
    },
    {
      "n": 135,
      "title": "Faha 135 taona",
      "whenLabel": "2008 – 2009",
      "leadText": "Nankalaza an’Andriamanitra noho ny 135 taona ny fiangonana. Nitokana ny 27 desambra 2009 ny asa vita.",
      "facts": [
        "Tsangan’asa ho amin’ny fankalazana: trano fisainana, trano fivoahana (fosse septique), polipitra sy alitara, tilikambo, tranon’ny sacristain ary fanatsarana ny trano vadim-piangonana R+2.",
        "Ny “Entreprise Dr RADO” (RAZAFINDRATSIMBA Adrien) no nanao ny asa."
      ],
      "status": "published",
      "updatedAt": "2026-08-19T12:44:12.328Z"
    },
    {
      "n": 140,
      "title": "Faha 140 taona",
      "whenLabel": "2013 · 1873–2013",
      "leadText": "Fankalazana 140 taona (1873–2013). Teo avaratry ny trano fiangonana dia nisy tany: tsy an’ny fiangonana io, fa nindramina natao parking.",
      "facts": [
        "Ny solotenan’ny Biraom-piangonana dia nanatona ny tompon’ny tany: RATOVONIRINA Martin mianadahy (taranak’Itpkl RAZAFINDRABE Justin), mpiara-mivavaka eto Antanetibe. Tsy sarotiny ry zareo, fa hoy izy ireo: “Fiangonana hiaraha-manana”.",
        "Ny tomban’io tany io dia tokony ho 7 000 000 Ar, fa ho fandraisan’izy mianadahy avy amin’ny asan’ny fiangonana dia nataony 5 000 000 Ar no nalohan’ny fiangonana.",
        "Nihoatra ny vidin’ny tany ny vola voangona, ka natao trano fanitarana: 155 m² ny velaran’ny aty trano ho fanitarana, mba hahazoana mandray ny mpivavaka indrindra amin’ny fotoan-dehibe.",
        "Hatao mafy ny “structure” mba hahazoana manohy azy: rihana 3 no azo atao eo ambony, ny ambany ho trano hivavahana.",
        "Samy nanolotra am-pitiavana araky ny fanambinany avy ny mpivavaka, tamin’ny karatra endrika biriky: 5 000 ar, 20 000, 100 000, 200 000 na 1 000 000 ar. Azo atao ny mamerina na mamerimberina ny fandraisan’anjara.",
        "Ny “coulage” ny “dalle”: samy tonga ny mpivavaka rehetra, nanomboka rehefa vita ny fotoam-bavaka tamin’ny 9 ora maraina. Tsy ankijanona ny atoandro, ary nandritra ny alina dia mbola nitohy ny ampitso ka tamin’ny 9 ora maraina no vita ny asa.",
        "Hakarina + 4,50 m ny lavan’ny trano, ary ny charpente ferme metallique tafo “galvabac”. ANDRIANARIMINO Selisoa Spendler no nanao ny maritrano; ny orinasa “Espace Metallique” nirinasan’ny mpirahalahy mpiara-mivavaka no nanao ny asa.",
        "“20 – 17”: nanomezana voninahitra an’Andriamanitra noho ny faha 20 taona naha-mpitandrina sy ny 17 taona niarahana nanompo ny Tompo ny FJKM Antanetibe sy ny Mpitandrina RANDRIANOELINA Hanitra mianakavy. Tao anatin’ny 21 taona niarahan’i Pst Hanitra sy ny fiangonana dia tena betsaka ny asa lehibe tontosa."
      ],
      "status": "published",
      "updatedAt": "2026-11-10T12:44:12.328Z"
    },
    {
      "n": 150,
      "title": "Jobily volamena faha 150 taona",
      "whenLabel": "1873 – 2023",
      "leadText": "Taonjobily faha 150 taonan’ny Fiangonana eto Antanetibe Fitiavana. Nofaranana ny 17 desambra 2023 ny taom-pankalazana.",
      "facts": [
        "Vita ny trano malalaka tsangambato faha 150 taona, ary natolotra ny Fiangonana izany noho ny asa fanompoana nataon’ny mpianakavin’ny finoana rehetra.",
        "Taorian’ny Novambra 2017, ny Mpitandrina RAZAFIARIZAKA Roland dia nanao ny famitana ny akany sy ny hafa fanampiny, ary taty aoriana ny “dalle” R+2 sy R+3.",
        "Nisy taona tsy maintsy nihatoan’ny asa, ny taona 2020, noho ny COVID-19.",
        "Tamin’ny faha 150 taona dia nanadio ny efitra ao amin’ny rihana voalohany ny mpiara-mivavaka mba ho azo ampiasaina amin’izay mety ilàna azy.",
        "Matoky sy mino isika fa ilay tafatsangana sy nihavao ihany koa ilay “Trano Fanahy”, ilay fanaka voafidy dia ilay Tempolin’Andriamanitra: ianao sy izaho ka itoeran’ny mason’Andriamanitra sy ny fon’Andriamanitra mandrakariva.",
        "Mankasitraka ny Mpitandrina nitarika RAZAFIARIZAKA Roland, ny Birao sy ny Komity faha 150 taona rehetra namana tamin’ity taon-jobily ity ny Filohan’ny Komity."
      ],
      "status": "published",
      "updatedAt": "2026-10-04T12:44:12.328Z"
    }
  ]
};
