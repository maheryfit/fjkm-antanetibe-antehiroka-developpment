import { assignPersonIds } from "./ids.js";
// Ireo olona voalaza ao amin’ny tantara (afa-tsy ireo mpitandrina efa ao amin’ny lisitry ny mpitandrina).
// refs : taona voalaza ao amin’ny frise (mampifandray amin’ny pejy taona).
// photo : sary avy amin’ny PDF (tsy misy sary famantarana raha tsy hita ao amin’ny PDF).

export const olonaGroups = [
  {
    id: "mpitantara",
    title: "Ireo Raiamandreny namela tantara sy ny mpanoratra",
    lead: "Ireo Raiamandreny nanome ny tantara voarakitra ao amin’ny boky, sy ilay nanoratra azy.",
    people: [
      {
        name: "RAKOTOMANGA I",
        role: "Dadabe · mpitantsoratry ny fiangonana nandritra ny taona maro · maritrano (maçon)",
        when: "1886 – 1964",
        note: "Taona 1920: nanome tany hanorenana ny fiangonana amin’izao fotoana izao. Taona 1957: nanao ny maritrano ny trano lehibe. Nodimandry ny taona 1964.",
        refs: ["1920", "1957", "1964"],
      },
      { name: "RATOVELO", role: "Dadabe · Raiamandreny namela tantara", when: "1879 – 1975", refs: [] },
      { name: "RAZANAJANDRY Victoire", role: "Mama · Raiamandreny namela tantara", when: "1922 – 2000", refs: [] },
      {
        name: "RAZAFINDRAKOTO Jean Robert",
        role: "Mpanoratra ny tantaran’ny fiangonana",
        when: "Taonjobily faha 150 · 2023",
        photo: { f: "jean-robert", cap: "RAZAFINDRAKOTO Jean Robert, mpanoratra" },
        refs: ["2023"],
      },
    ],
  },
  {
    id: "komity",
    title: "Filohan’ny komity fankalazana",
    lead: "Ireo nitarika ny komity nandritra ny jobily samihafa.",
    people: [
      { name: "Atoa RAKOTOARISON Hiaja", role: "Filohan’ny komity fankalazana", when: "Faha 130 taona", refs: [] },
      { name: "Atoa RANDRIAMANANTENA Rodolph", role: "Filohan’ny komity fankalazana", when: "Faha 135 taona · 2008", refs: ["2008"] },
      { name: "Atoa RATEFINJANAHARY Elie", role: "Filohan’ny komity fankalazana", when: "Faha 140 taona · 2013", refs: ["2013"] },
      {
        name: "Atoa ANDRIAMIANDRA Miadanarivo",
        role: "Filohan’ny komity “20 – 17”: faha 20 taona naha-mpitandrina sy 17 taona niarahana nanompo ny Mpitandrina Hanitra",
        when: "2013",
        refs: ["2013"],
      },
      {
        name: "Atoa RAJERISON Liva",
        role: "Filohan’ny komity fankalazana, Jobily volamena faha 150 taona",
        when: "2023",
        photo: { f: "rajerison-liva", cap: "RAJERISON Liva, filohan’ny komity fankalazana" },
        refs: ["2023"],
      },
    ],
  },
  {
    id: "kristiana-tovolahy",
    title: "Ny “Kristiana Tovolahy”, 1957",
    lead: "Ny fikambanana tovolahy nitarika ny asa fanorenana ny trano lehibe. Ireto 4 mirahalahy ireto no nitarika azy.",
    photo: {
      f: "kristiana-tovolahy",
      cap: "Mitsangana: Razafinarivo. Mandohalika, ankavanana miankavia: Rasoamanana, Rakotonantoanina, Razafindrakoto.",
    },
    people: [
      { name: "RAKOTONANTOANINA", role: "Filoha", when: "1957", refs: ["1957"] },
      { name: "RAZAFINARIVO", role: "Filoha lefitra", when: "1957", refs: ["1957"] },
      { name: "RAZAFINDRAKOTO", role: "Mpitantsoratra", when: "1957", refs: ["1957"] },
      { name: "RASOAMANANA", role: "Mpitam-bola", when: "1957", refs: ["1957"] },
    ],
  },
  {
    id: "mpiasa",
    title: "Ireo nanao ny asa fanorenana sy ny fanitarana",
    lead: "Maritrano, mpandray asa ary mpiara-mivavaka nanampy tamin’ny fanitarana ny fiangonana.",
    people: [
      { name: "RABARY", role: "Nandrafitra ny tafon’ny tilikambo", when: "1962", refs: ["1962"] },
      { name: "AVIAZY Justin", role: "Mpiara-mivavaka · nanolotra ny soso-kevitra hanitarana ny fiangonana (hanitatra 8,50 m ny lavany)", when: "2000", refs: ["2000"] },
      { name: "Mr LALASON", role: "Mpiara-mivavaka · nantsoin’i Aviazy Justin niaraka tamin’ny mpanoratra mba handre ny soso-kevitra", when: "2000", refs: ["2000"] },
      { name: "RANDRIAMPARANY Louis", role: "Niantoka ny asa fanitarana ny fiangonana 30 m × 12 m", when: "2000", refs: ["2000"] },
      { name: "RAMALANJAONA Solofo", role: "Niantoka ny asa rihana beton", when: "2000", refs: ["2000"] },
      { name: "RAZAFINDRATSIMBA Adrien", role: "Entreprise Dr RADO · nanao ny asa fankalazana ny faha 135 taona", when: "2008 – 2009", refs: ["2008", "2009"] },
      {
        name: "Mr ANDRIANARIMINO Selisoa Spendler",
        role: "Maritrano ny charpente ferme metallique tafo “galvabac” (orinasa “Espace Metallique” nirinasan’ny mpirahalahy mpiara-mivavaka)",
        when: "2013",
        refs: ["2013"],
      },
      {
        name: "RATOVONIRINA Martin mianadahy",
        role: "Solotenan’ny tompon-tany (taranak’Itpkl RAZAFINDRABE Justin) · nampindrana ny tany ho parking",
        when: "2013",
        refs: ["2013"],
      },
    ],
  },
  {
    id: "mpitandrina-hafa",
    title: "Mpitandrina sy iraka hafa",
    lead: "Ireo mpitandrina tsy ao amin’ny lisitry ny mpitandrina nitondra ny fiangonana, nefa voalaza ao amin’ny tantara.",
    people: [
      { name: "Pst RAZAFIMANANTSOA Edmond", role: "Mpampianatra teny amin’ny Kolejy Teolojika · naiditra teto nandritra ny 9 volana", when: "1995", refs: ["1995"] },
      { name: "Pst VAVIMARO Arlette", role: "Vadin’i Edmond · gestionnaire teny amin’ny kolejy", when: "1995", refs: ["1995"] },
      { name: "Mpitandrina RABEARIVELO Lanto", role: "“Delegue” napetraky ny Biraon’ny Synodamparitany", when: "Aogositra 2017", refs: ["2017"] },
      { name: "Georges RAKOTONDRAHASY", role: "Katekista · namorona ny FMK (18 septambra 2016)", when: "2016", refs: [] },
      { name: "Ernest RAZAFINDRATSIMBA", role: "Katekista · namorona ny FMK (18 septambra 2016)", when: "2016", refs: [] },
    ],
  },
  {
    id: "isan-tanana",
    kind: "list",
    title: "Ireo nitarika isan-tanàna, 1965",
    lead: "Olona nitarika isan-tanàna teo amin’ny Fiangonana sy Sampana.",
    items: [
      ["Antanetibe", "RANDRIAMANANTENA, RAZANAMIHETRA Pauline, RAKOTONANTOANINA, RAZAFINDRAKOTO, RAZAFIMIHETRA Hyp"],
      ["Maibahoaka", "RAZAFINARIVO, RAZANAJAFY I"],
      ["Mandrosoa", "RASOLOSON, RAVAOARISOA"],
      ["Ambohitravao", "RAZANAKOTO, RASOARIZAY Pauline"],
      ["Ambohibao", "RAKETABAZAHA"],
    ],
    refs: ["1965"],
  },
  {
    id: "mpitantsoratra",
    kind: "list",
    title: "Ireo mpitantsoratry ny fiangonana nifandimby",
    items: [
      ["Mpitantsoratra", "RAKOTOMANGA I, RANDRIAMANANTENA, RASOLOSON, RANDRIANJATOVO Céléstin, RAKOTOVAO, RAVAOZANANY, RAKOTOARIMANANA Emile, RAMANDASOA Benah Manuella, ANDRIAMASIMANANA Sandimanana, RAJERISON Rivo Sambatra (natao jobily volafotsy 25 taona), RAKOTOARIMALALA Eugène"],
    ],
    refs: [],
  },
  {
    id: "zava-maneno",
    kind: "list",
    title: "Ireo nomen’ny Tompo talenta amin’ny fitendrena zava-maneno",
    lead: "Taona 1985: nanana orgue électrique ny fiangonana. Taona 2010: nividy synthétiseur noho ny fahasimban’ny orgue. Apetraka amin’ny Tompo ny mba hananan’ny fiangonana Antanetibe Orgue tuyaux ho fiderana Azy.",
    items: [
      ["1890", "RAINISOANALY"],
      ["1900", "Itplahy RAZAFIMIHETRA"],
      ["1965", "RANDRIANASOLLO Frederic, RABEMANANTSOA Barson Charles"],
      ["1980", "RAZANAKOTO Rodin"],
      ["1983", "RANDRIAMANANA Daniel, RAHARINAVALONA Mamy, RABEHARIMANANA René Claude"],
      ["1988", "RAZAFIMIHETRA Fidelys"],
      ["1990", "RABARY André"],
      ["1992", "CAROL Fabien"],
      ["1996", "RAKOTONIRINA Fenoherimbola"],
      ["2000", "RAZANAKOTO Rado"],
      ["2021", "ANDRIANILANA Roja Tianaharijaona"],
      ["2022", "ANDRIANANTENAINA Jean Jacques"],
    ],
    refs: [],
  },
];

// ny pejy sampana dia misy ny filohan’ny sampana tsirairay (jereo ny pejin’ny sampana)
assignPersonIds(olonaGroups.flatMap((g) => g.people || []));
export const allPeople = olonaGroups.flatMap((g) => (g.people || []).map((p) => ({ ...p, group: g.id })));
