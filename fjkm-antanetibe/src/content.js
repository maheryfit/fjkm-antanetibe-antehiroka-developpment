// Tout le contenu vient de « Tantaran'ny fiangonana nandritra ny 150 taona » (PDF, 86 pages).
// Textes abrégés, jamais réécrits. Un champ vide = à compléter.

export const site = {
  name: "FJKM Antanetibe Fitiavana",
  place: "Antehiroka, Antananarivo",
  jubilee: "Jobily faha 150 taona",
  years: `1873-${new Date().getFullYear()}`,
  verse: {
    text: "Fa efa nofidiko sy nomahasiniko ity trano ity mba itoeran’ny anarako mandrakizay, ary ny masoko sy ny foko ho ao mandrakariva.",
    ref: "II Tantara 7:16",
  },
  sendoff: {
    text: "Ary indro Izaho momba anareo mandrakariva ambarapahatongan’ny fahataperan’izao tontolo izao.",
    ref: "Matio 28:20b",
  },
};

export const village = {
  intro:
    "Tamin’ny fotoana nanjakan’Andrianampoinimerina dia nonina tany amin’ny tànana iray tany avaratr’Ivato tany ny mponina teo Antanetibe. Nisy tsy fifanarahana tamin’ny tànana nifanila taminy, ka nampanao “filokana” ny mpanjaka.",
  move:
    "Ny tànana nisy ny mponina teto no hafindra. Hoy ny mpanjaka: “Mitadiava tanety malalaka hamindrana ireto.” Teto amin’ity tanety malalaka ity no nametrahana ireo olona, dia lasa Antanetibe ny tànana.",
  settle:
    "Tamin’ny taona 1790–1800 no tonga teto ny mponina. Nanorina ny tànana izy ireo ary nanao hadivory ho fiarovana azy, eo amin’ny 2 m ny halaliny. Misy tamboho 10 manodidina, ary ny lehibe indrindra dia antsoina hoe “Tamboho be”.",
  faith:
    "Fanompoan-tsampy sy fanompoana razana no niainan’ny olona teto Antanetibe. “Raha tsy mbola tonga ny MAZAVA dia manjaka ny aizina.” Nefa rehefa ampy ny fizarana ny Filazantsara, dia nandray ny finoana marina an’i Jesoa Kristy ny olona.",
  facts: [
    { big: "≈ 80", small: "lahy hombam-bady aman-janaka" },
    { big: "10", small: "tamboho manodidina ny tànana" },
    { big: "2 m", small: "ny halalin’ny hadivory" },
  ],
};

// stage : étape de la maquette 3D (-1 = terrain nu)
export const stages = [
  { year: "1873", label: "Trano zozoro" },
  { year: "1920", label: "15 m × 7 m" },
  { year: "1957", label: "20 m × 12 m" },
  { year: "1962", label: "Tilikambo sy lakolosy" },
  { year: "2000", label: "30 m × 12 m" },
  { year: "2013–2023", label: "Rihana R+3" },
];


export const chantier = {
  intro:
    "Taona 1957. Raikitra fa hanorina trano lehibe, ary ny kristiana rehetra no nandray anjara. Ny tovolahy ao amin’ny fikambanana “Kristiana tovolahy” no nitaona vato sy biriky, ny vehivavy nantsaka tamin’ny vovo, ary ny zokin-jokiny teo amin’ny fandrahoan-tsakafo.",
  figures: [
    { big: "2 ariary", title: "Isaky ny talata", text: "Nitondra vary 1 kapoaka sy vola 2 ariary hividianana laoka ny kristiana, samy mahafoy ny fivelomany." },
    { big: "30 talata", title: "Ny rindrina", text: "Nandritra ny 30 talata no nandrafetana ny rindrina dia tonga teny amin’ny tapenaka ilay trano fiangonana." },
    { big: "1960", title: "Ny lakolosy", text: "Vita ny fanafoana ny trano, ary rafitra ny fananganana ny tilikambo hametrahana ny lakolosy." },
  ],
  bell: "Lakolosy miantso ny rehetra, na ny efa mpivavaka na ny tsy mino, ary mampahatsiahy ny fotoana amin’ny Tompo.",
};

export const pastors = [
  { name: "RAINIZAFIMANANA", years: "1873 – 1885" },
  { name: "RAINISOAMODY", years: "1886 – 1888" },
  { name: "RAINISOANALY", years: "1889 – 1900" },
  { name: "RAINIZANAMANGA", years: "1901 – 1940" },
  { name: "RAMAMONJISOA", years: "1945 – 1947" },
  { name: "RAZAFINDRAKOTO Alphonse", years: "1949 – 1986" },
  { name: "RAJOMALAHY Joseph", years: "1987 – 1989" },
  { name: "RASOLOMANANA Jafetra", years: "1990 – 1995", img: "boky/p17" },
  { name: "RANDRIANOELINA Hanitra", years: "1996 – 2017", img: "jobily/p22-a" },
  { name: "RAZAFIARIZAKA Roland", years: "2017 – …", current: true, img: "roland" },
];

export const sampana = [
  { code: "SA", name: "Sekoly Alahady", year: 1877, info: "Ankizy 400 mahery kely amin’ny 2023, ary mpampianatra 24. Nankalaza ny faha 135 taona tamin’ny 2012." },
  { code: "Taniketsa", name: "Zanatsampana", year: 2008, info: "Niorina ny 12 Martsa 2008. Nankalaza ny faha 15 taona ny 26 Martsa 2023." },
  { code: "Dorkasy", name: "Sampana vehivavy", year: 1937, info: "Mpikambana 65 mirahavavy. Manampy ny sahirana isan-taona." },
  { code: "STK", name: "Sampana Tanora Kristiana", year: 1951, info: "Niorina tamin’ny 1951 tamin’ny alalan’Itompokolahy RAZAFIMIHETRA Hippolite." },
  { code: "Feon’ny Famonjena", name: "Zanatsampana", year: 1984, info: "Niorina ny 11 Jona 1984. Manodidina 35 mianadahy mianaka ny mpikambana." },
  { code: "SLK", name: "", year: 1997, info: "Niorina ny 24 Oktobra 1997. Manodidina 52 ny mpikambana ankehitriny." },
  { code: "SAFIF", name: "Sampana Fifohazana", year: 1997, info: "Mpikambana 102 sy mpiandry 32. Nanorina fiangonana Ambatolahy tany Melaky." },
  { code: "SAMPATI", name: "Tily sy Mpanazava", year: 1997, info: "Notokanana ny 25 Mey 1997, “Fivondronana Oliva” laharana 146. Ankizy beazina eo amin’ny 80." },
  { code: "VFL", name: "", year: 1999, info: "Niorina ny 23 Mey 1999. Mpikambana 53." },
  { code: "SVM/RF", name: "Sampana Vokovokomanga", year: 2001, info: "Mpikambana eo amin’ny 60. Nanangana ny ivon-toerana fihainoana HYSOPA tamin’ny 2023." },
  { code: "VAS", name: "Vaomiera Asa Sosialy", year: 2014, info: "Niorina ny 16 Febroary 2014 hanampy ireo mila vonjy. Mpikambana 35." },
  { code: "FMK", name: "Mpitoriteny sy Katekista", year: 2016, info: "Niorina ny 18 Septambra 2016 nataon’ny Pasteur Hanitra sy ny katekista." },
];

export const daughters = {
  near: [
    "Amboropotsy Fiorenena",
    "Maibahoaka Fahamarinana",
    "Mandrosoa Fitroafana ao amin’ny Kristy",
    "Tanjondava",
  ],
  built: [
    { name: "Tsangambato (Fit Betsizaraina), Faritra Atsinanana", by: "Naorin’ny sampana Vokovokomanga sy Rantsana Fanantenana, 2016–2018", img: "tsangambato", alt: "Fiangonana Tsangambato Betsizaraina", img2: "boky/p25-a" },
    { name: "Ambatolahy, Faritra Melaky", by: "Naorin’ny sampana Fifohazana, notokanana tamin’ny 2023", img: "ambatolahy", alt: "Fiangonana Ambatolahy" },
  ],
  together: [
    "Ampefiloha (Ambohitrimanjaka)",
    "Antanantanana – Betela",
    "Mahitsy Famonjena",
    "Soavinimerina mpiandry tsara",
    "Miandrarivo Fifaliana",
    "Aumonerie Anjanamasina",
    "Antaninandro",
  ],
  regions: [
    "Antanetibe",
    "Ambohiminono Ambatotokana",
    "Maibahoaka",
    "Mandrosoa",
    "Ambohitravao – Talatamaty",
    "Ambohibao – Antananarivo",
  ],
};

export const jubilee = {
  message: {
    text: "Misaotra an’Andriamanitra isika noho ny nahatontosan’izao Taonjaobily faha 150 taonan’ny Fiangonana eto Antanetibe Fitiavana izao (1873–2023), nofaranana anio 17 desambra 2023.",
    by: "RAJERISON Liva",
    role: "Filohan’ny Komity fankalazana",
  },
  photos: [
    { src: "jub-ceremonie", alt: "Ny mpitandrina sy ny mpiara-miasa mandritra ny fankalazana", cap: "Fankalazana faha 150 taona" },
    { src: "jub-foule", alt: "Ny kristiana sy ny mpitandrina mivory mandritra ny fankalazana", cap: "Ny kristiana mivory" },
    { src: "jub-jaune", alt: "Ny kristiana miaraka mitafy akanjo mavo", cap: "Ny komity sy ny kristiana" },
    { src: "jub-salle", alt: "Ny efitrano ao amin’ny fiangonana mandritra ny fankalazana", cap: "Ao anatin’ny fiangonana" },
  ],
  thanks: "Misaotra ny Tompo nahazoana nanatanteraka izao tantaran’ny FJKM Antanetibe Fitiavana Antehiroka izao.",
};

/* Frise 2 — ny tantara tsy momba ny fanorenana / fanavaozana ny trano fiangonana.
   tag: tanana | finoana | mpitandrina | fiainam-piangonana */
