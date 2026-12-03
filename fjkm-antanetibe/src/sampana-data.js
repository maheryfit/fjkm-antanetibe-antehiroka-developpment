// Tantaran'ny sampana tsirairay — avy amin'ny pejy 44 hatramin'ny 83 amin'ny boky (Tantara FJKM Antanetibe Fitiavana).
// Bloc : { h: lohateny, p: [paragrafy], kv: [[lohateny, sanda]], ul: [zavatra], after: [paragrafy aorian'ny lisitra] }
// Sary : { f: anaran'ny rakitra ao amin'ny images/sampana, cap: soratra eo ambanin'ny sary (raha misy ao amin'ny boky) }

export const sampanaPages = [
  {
    slug: "sa",
    code: "SA",
    title: "Sekoly Alahady",
    year: 1877,
    founded: "1877, notontosain’ny mpitandrina tamin’izany",
    blocks: [
      { h: "Ireo namorona sy filoha nifandimby", ul: ["RAINIZAFIMANANA, Mpitandrina", "RAKOTOMANGA, diakona", "RAKETABAZAHA", "RAZAFIMIHETRA Pauline", "RASOARIZAY Pauline"] },
      { h: "Taonjobily na fankalazana efa nandalovana", p: ["Ny taona 2012 no nankalazaina ny jobily faha-135 taona ny sampana Sekoly Alahady, izay notarihan’ny Filoha S.A RAVAOAHARISOA Jeannine sy ireo birao niaraka taminy."] },
      { h: "Fanamarihana manokana", p: ["Isaorana an’Andriamanitra fa tamin’ny taona 1940 dia niisa 20 teo ny isan’ny S.A tamin’izany, fa ankehitriny kosa dia 400 mahery kely eo ny isan’ireo ankizy S.A. amin’izao fankalazana ny faha-150 taonan’ny fiangonana izao."] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Ny Filoha", "RAHARIMALALA Claudia Arlette"], ["Mpampianatra", "24"]],
        ul: ["Birao: RAJERISON Liva", "RAZAFINDRAHETY Tantely", "RAVAOMIARINTSOA Zoly Lalaina", "RATOLOJANAHARY Rado Niaina", "RAZANADRASOA Marie Louise", "RAKOTO Vaoharinoronjanahary"],
      },
    ],
    verse: { text: "Mampahery antsika rehetra mba hafana fo amin’ny asan’i Tompontsika amin’izao taon-jobily izao, ary hitory hatrany ny filazantsara amin’ny olombelona rehetra.", ref: "Lioka 15:15" },
    photos: [{ f: "sa-1" }, { f: "sa-2" }, { f: "sa-3" }, { f: "sa-4" }],
  },
  {
    slug: "taniketsa",
    code: "Taniketsa",
    title: "Zanatsampana Taniketsa",
    year: 2008,
    founded: "12 Martsa 2008",
    blocks: [
      { h: "Ireo ray amandReny namorona", ul: ["RANDRIANOELINA Hanitra, Mpitandrina", "Ramatoa ANDRIANARIVELO Toky Harilanto", "Andriamatoa ANDRIANOELINA Kanto"] },
      { h: "Taonjobily na fankalazana efa nandalovana", p: ["Fankalazana ny faha-15 taona nijoroana ny Alahady 26 Martsa 2023."] },
      { h: "Fanamarihana manokana ho amin’ny taon-jobily 150 taonan’ny fiangonana", p: ["Ho fiangonana vonona ny amin’ny fihavian’i Jesoa Kristy anie ny FJKM Antanetibe Fitiavana."] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Mpiandraikitra 1", "RAMBOARISON Vololonirina"], ["Mpitantsoratry ny vola + PV", "RAZAIARIMANANA Jacqueline"], ["Mpitahiry vola", "RASOANASOLO Adeline"], ["Chef Chorale", "ANDRIANARIVELO Toky Harilanto"]],
      },
    ],
    photos: [{ f: "taniketsa-1" }, { f: "taniketsa-2", cap: "Ireo mpiandraikitra" }, { f: "taniketsa-3", cap: "Ireo ankizy mpikambana mavitrika" }],
  },
  {
    slug: "stk",
    code: "STK",
    title: "Sampana Tanora Kristiana",
    year: 1951,
    founded: "1951",
    blocks: [
      { h: "Ray amandReny namorona", p: ["Itompokolahy RAZAFIMIHETRA Hippolite."] },
      { h: "Ireo filoha nifandimby", ul: ["RASOLOSON", "RANDRIAMANANTENA", "RAHARIVELO Juliette", "RANOROSOA Perle", "RABENANDRIANINA Charles", "RANDRIANJATOVO Célestin", "RAHOLINIRINA Voahangy", "RANALISON Ginette Hanta", "RAZANAKOLONA Vololona Rota", "RAMANDIMBIARISON Bako", "RAZANAKOTO Tahiana"] },
      {
        h: "Ny chorale nisy",
        p: [
          "Taona 1970: nisy chorale anankiroa, dia ny “Akon’ny Martiora” sy ny “Fanevan’i Davida”.",
          "Nisy chorale telo ihany koa: “Feon’ny famonjena” (1983-1984). Rehefa nitsangana ny ZF dia tsy maintsy nasiana anarana ny STK, izay no niteraka ny TAKRIVA (1989). Izay tsy niditra antoko mpihira dia mpikambana STK tsotra.",
          "Nisy ihany koa ny FIKRIMA (fikambanan’ny maintimolaly) ny taona 1990. Rava noho ny disadisa tamin’i Pasitera JAFETRA.",
          "2001: niorenan’ny STKM (Sampana Tanora Kristiana Mpihira).",
          "Taona 2000: ankoatry ny zana-tsokajy mpihira dia nisy koa STK SPORT (fanatanjahan-tena) izay notarihan’Itompokolahy RAHAJAMANANA (Dida).",
        ],
        ul: ["Fanevan’i Davida", "FIKRIMA", "Feon’ny Famonjena", "TAKRIVA", "STKM", "STK SPORT"],
      },
    ],
    photos: [{ f: "stk-1" }, { f: "stk-2" }, { f: "stk-3" }, { f: "stk-4" }],
  },
  {
    slug: "feon-ny-famonjena",
    code: "Feon’ny Famonjena",
    title: "Feon’ny Famonjena",
    year: 1984,
    founded: "Alahady 11 Jona 1984",
    blocks: [
      { h: "Ireo namorona", kv: [["Filoha", "Itompokolahy SANDIMANANA Andriamasomanana"]], after: ["Ary ireo andiana katekomena noraisina ho MFT ny 11/06/1984."] },
      { h: "Taon-jobily na fankalazana efa nandalovana", p: ["5 taona – 15 taona – 25 taona – 35 taona."] },
      { h: "Fanamarihana manokana", p: ["Ohabolana 27:2."] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Ny Filoha", "RAKOTONDRAMASY Jean Bruno (Mpisolo toerana)"], ["Birao", "RAJERISON Rasaona Andry Lova T"], ["Mpikambana", "manodidina 35 mianadahy mianaka"], ["Mpampianatra", "24"]],
      },
    ],
    verse: {
      text: "Isaorana Andriamanitra Tsitoha, ny Mpitandrina, ny Filoha sy ny komitin’ny jobily ary ny sampana rehetra sy ny Kristiana manontolo. Mahereza, aza reraka! “Mba hahafantatra izany ny taranaka ho avy, dia ny zaza mbola hateraka ka hitsangana hitory izany amin’ny zanany kosa.”",
      ref: "Salamo 78:6",
    },
    photos: [],
  },
  {
    slug: "dorkasy",
    code: "Dorkasy",
    title: "Dorkasy, sampana vehivavy",
    year: 1937,
    founded: "1937",
    blocks: [
      { h: "Ireo ramatoa isany namorona", ul: ["RASOARIZAY Pauline", "RAZANATSOA Julienne", "RAMARIARISOA Odette", "RAMANDASOA Manuella", "RALALAHARISOA Aimée Charlotte", "RAZAFINDRAMANGA Bernadette", "RANIVO Herisoa Tabiha"] },
      { h: "Taonjobily na fankalazana efa nandalovana", ul: ["2012: fankalazana ny faha-75 taona", "2022: fankalazana ny faha-85 taona"] },
      { h: "Fanamarihana manokana", ul: ["Fanampiana ho an’ny sahirana isan-taona.", "Fizarana fitaovana ho an’ny mpanala fanadinana.", "Tsangambato’ny faha-85 taona: fanolorana varavarankely enina (06)."] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        p: ["Miisa 65 mirahavavy."],
        kv: [["Ny Filoha", "RANIVO Herisoa Tabiha"], ["Filoha mpanampy", "RASOARINORO Miriette Claire"], ["Mpitahiry vola", "RAHANTANIRIN Marie Louise"], ["Mpitantsoratry ny vola", "RAZANAKOTO Vololoniaina"], ["Mpitantsoratra 1", "RAZAFINDRAMBAHY Christine"], ["Mpitantsoratra 2", "RAMERITAHIANA Yvette"], ["Mpanolon-tsaina", "RAZAFINDRAMANANA Marie Jeanne"]],
      },
    ],
    verse: { text: "Ho taon-jobily hanamarika ny fiangonana sy ny Kristiana manontolo, na ara-panahy, na arak’asa." },
    photos: [{ f: "dorkasy-1" }, { f: "dorkasy-2", cap: "Ivon’ny fankalazana faha-85 taona sampana Dorkasy – Antanetibe Fitiavana" }],
  },
  {
    slug: "slk",
    code: "SLK",
    title: "SLK",
    year: 1997,
    founded: "24 Oktobra 1997",
    blocks: [
      { h: "Ireo namorona", kv: [["Filoha", "RAKOTONIRINA Jean Claude Stéphanson"], ["Lefitra", "RALAHIOVA Louis"], ["Sekretera PV", "RAKOTONDRAHASY Georges"], ["Sekretera Vola", "RABEARISON Edmond"], ["Mpitam-bola", "RANDRIAMANJATO Jean José"], ["Mpanolon-tsaina", "RANDRIAMPARANY Louis & RAKOTONIRINA Jean Michel"]] },
      { h: "Taonjobily na fankalazana efa nandalovana", ul: ["Faha-10 taona (1997-2007)", "Faha-15 taona (1997-2012)", "Faha-20 taona (1997-2017)", "Jobily faha-25 taona (1997-2022)"] },
      {
        h: "Fanamarihana manokana",
        p: ["Tamin’ny fankalazana ny faha-20 taonan’ny SLK 2017 dia tafatsangana ny Zanatsokajy SOLOFON’I JESE na ZLK, io no tsangambaton’ny SLK/20 TAONA."],
      },
      { h: "Ireo filoha nifandimby", ul: ["RAKOTONIRINA Jean Claude Stéphanson", "RAZANAKOTO Rodin", "RAMIARISOA Soloson Harivelo Noely", "RAKOTOBE Joeliarisoa Malala", "RAKOTORAFARALAHY Mamy"] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Ny Filoha", "RAKOTORAFARALAHY Mamy"], ["Lefitra", "RAKOTONIRINA Jean Claude Stéphanson"], ["Mpikambana", "52 eo ho eo"]],
        ul: ["Birao: RANDRIARIMALALA Jean Louis Gilbert", "RANDRIAMAMPIANINA Jean Pierre", "RALAIMIARINTSOA Andrianandrasana", "RAKOTONDRABARY", "ANDRIANIAINA Fetiarisoa", "RAKOTOBE Joeliarisoa Malala (KL)"],
      },
      { h: "Ireo mpiandraikitra SOLOFON’I JESE", ul: ["RAHARISON Michel Pierrot", "RAKOTOARIMANANA Philbert", "Carles Lucas"] },
    ],
    verses: [
      { text: "Miorena tsara, aza miova, ary mahefà be mandrakariva amin’ny asan’ny Tompo.", ref: "I Kor 15:58" },
      { text: "Miadia ny adin-tsaran’ny finoana, hazony ny fiainana mandrakizay.", ref: "I Tim 6:12" },
      { text: "Fa raha izaho sy ny ankohonako kosa, dia hanompo an’i Jehovah izahay.", ref: "Josoa 24:15b" },
    ],
    photos: [{ f: "slk-1" }],
  },
  {
    slug: "safif",
    code: "SAFIF",
    title: "Sampana Fifohazana",
    year: 1997,
    founded: "1997",
    blocks: [
      {
        h: "Ny fiforonany",
        p: [
          "Pasteur JAFETRA no mpitandrina tamin’izany (Mama Bako, Neny Rasoarizay, kapiteny Liva, Mlle Sahondra). Noho ny maha samihafa ny toby nanokanana azy ireo anefa dia tsy tafatsangana mihintsy ny sampana, fa ny asa sy fampaherezana isaky ny alahady faha-5 kosa dia notanterahana ihany.",
          "Tamin’ny taona 1999 anefa Pasteur Hanitra no mpitandrina. Rehefa niampy roa (02) ny mpiandry dia niseho ny asan’ny Tompo ka zazavavy kely iray narary no nataon’ny Tompo fitaovana. Novoriana ny mpiandry hiasa ary rehefa vita ny asa dia nifanaraka ny rehetra fa handeha aroso ny asa. Natsangana ny birao ka sefala no natao mpitarika.",
        ],
      },
      { h: "Ireo birao vonjimaika", kv: [["Filoha", "Mr Edmond"], ["Filoha lefitra", "Mlle Eliane (efa maty)"], ["Mpitantsoratra", "Mr Damy"], ["Mpitam-bola", "Mr Liva"], ["Mpanolo-tsaina", "Mama Bako sy Mlle Sahondra"]] },
      {
        h: "Ny fandrosoana",
        p: [
          "Niroso hatrany ny asa ka nentina ihany koa ireo mpandray efa hita fa matotra mba hihira sy hitazona ny marary. Resy lahatra izy ireo hiditra Sefala hanao mpiandry ka nisy fito (7) mianadahy izy ireo teo, dia tsy nijanona intsony ny asa-pifohazana teto amin’ny fiangonana.",
          "Amin’izao ankehitriny izao dia miisa 102 ny mpikambana; ary miisa 32 ny mpiandry. Teraka ihany koa ny seham-pitaizana “Ny Feo Miantso” tamin’ny 27 Febroary 2022 ka miisa 70 ny mpikambana.",
        ],
      },
      { h: "Taona 2011", kv: [["Filoha", "RANALISON Hanta Ginette"], ["Filoha lefitra", "RAMBOARISON Rivo Anjarasoa"], ["Mpitantsoratra", "Hantamalala"], ["Mpitantsoratry ny vola", "RAJOMARIMANGA"], ["Mpitam-bola", "RAKOTOARIMANANA Philbert"], ["Mpanolo-tsaina", "Bebe Razanany & RASOAMALALA Noeline"]] },
      { h: "Taona 2015 – 1 Febroary", kv: [["Filoha", "RANALISON Hanta Ginette"], ["Filoha lefitra", "RAKOTONIRINA Jean Michel"], ["Mpitantsoratra", "RAOLIVOLOLONA Rondro Lalaina"], ["Mpitantsoratry ny vola", "RAMANDIMBIARISOA Bako Harilala"], ["Mpitam-bola", "RASOARISOA Emilienne"], ["Mpanolo-tsaina", "RAKOTOARISAONINA Richard, MAHANDRISOA Lala Robson"]] },
      { h: "10 Martsa 2019", kv: [["Filoha", "RAZAFINDRAVAO Pascaline"], ["Filoha lefitra", "RAKOTOARISAONINA Richard"], ["Mpitantsoratra", "RAOLIVOLOLONA Rondro Lalaina"], ["Mpitantsoratry ny vola", "ANDRIAMIHAJAMANANA Parson"], ["Mpitam-bola", "RAMBOARISON Rivo Anjarasoa"], ["Mpanolo-tsaina", "RANALISON Hanta Ginette, MAHANDRISOA Lala Robson"]] },
    ],
    verse: {
      text: "Koa aza menatra ny ho vavolombelon’ny Tompontsika, na ahy mpifatony ianao; fa aoka ianao ho mpiombona ny fahoriana noho ny filazantsara araka ny herin’Andriamanitra, Izay namonjy antsika sy niantso antsika tamin’ny fiantsoana masina, tsy araka ny asantsika, fa araka ny fikasany sy ny fahasoavany izay nomena antsika tao amin’i Kristy Jesoa hatry ny fony fahagola.",
      ref: "II Tim 1:8-9",
    },
    photos: [{ f: "safif-1" }, { f: "safif-2" }, { f: "safif-3" }],
  },
  {
    slug: "sampati",
    code: "SAMPATI",
    title: "Tily sy Mpanazava",
    year: 1997,
    founded: "1997, notokanana ny 25 Mey 1997",
    blocks: [
      { h: "Ny anarana", p: ["Nomena ny anarana hoe FIVONDRONANA OLIVA, mitondra ny laharana 146ème."] },
      {
        h: "Ny komitim-pivondronana namorona",
        kv: [["Filoha", "RAMANDASOA Manuella"], ["Filoha mpanampy", "RAZAIARIVELO Razafindramanitra"], ["Mpitantsoratra PV", "RAZAFIHANITRINIAINA Hantavololona"], ["Mpitantsoratry ny vola", "ANDRIANONINARIVO Hanitra"]],
        ul: ["Mpanolo-tsaina: ANDRIANTSEHENO Lala", "RANIVO Herisoa Tabiha", "RAVELONTSOA Lydia", "RAZAFINDRAMANGA Honorantine"],
      },
      { h: "Ireo mpiandraikitra Tily sy Mpanazava", ul: ["RAKOTONDRAZAFY Pascal", "ANDRIANARIMINO Selisoa Spindler", "NANTENAINA Eric Fidelis", "ANDRIAHANTARISON Ralaiarisely A.", "RANIVOHERISOA Mahefanirina", "RAMASIARIVAO Rinah Arlette", "ANDRIAMIHETRASOA Andovelonaina", "SOLOFONIAINA Tianarisoa Stella", "RAZAIARISOA Bodovoahangy", "RAMAROVAOARISOA Nantenaina S.", "RAMASIARISOA Heriniaina", "RAZANAMPARANY Fanjaniriana", "RASOARILALAINA Oliniaina", "ANDRIAMANALINA Titenia Annick"], p: ["Ireo ankizy nobeazina tao amin’ny Tily sy Mpanazava: miisa 60 ankizy."] },
      { h: "Taon-jobily na fankalazana efa nandalovana", ul: ["10 taona", "15 taona", "20 taona", "25 taona: mbola ao anatin’ny fankalazana"] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Filoha", "RAKOTOMALALA Andrianarisata"], ["Filoha mpanampy", "RASELAMANANA Robine"], ["Mpitantsoratra PV", "RANIVOHERISOA Mahefanirina"], ["Mpitantsoratry ny vola", "RAKOTONANTOANINA Heriniaina"], ["Mpitahiry vola", "RABODOALIVELO Vololoniaina"], ["Mpandinim-bola", "RAMANDIMBIARISOA Zo Harilala, SAOTRA Natiora"]],
        p: ["Ny isan’ny ankizy beazina: eo amin’ny 80 isa eo ho eo."],
      },
      { h: "Ireo mpiandraikitra Tily sy Mpanazava amperin’asa", ul: ["RAZAFIARIZAKA Sendraniaina Nomentsoa", "RABEARISON Malala Toavina", "RAZAFIMAHANDRY Anja Fenotiana", "RABEARISON Andomboahangy Lalaina", "RANDRIANOHERISON Miora Niaina", "RAKOTONANTOANINA Harinaivo", "JONATHAN", "HERITIANA", "MANJAKASOA Noavy Jessica", "NOMENA", "RAKOTONANTOANINA Hyacinthe"] },
      {
        h: "Fanamarihana manokana",
        p: [
          "Ny ankamaroan’ny mpiangona eto Antanetibe dia efa nandalo tao anaty sampana Mpanazava sy Tily 146ème, ary ny sampana tsirairay avy dia ahitana Mpanazava na Tily.",
          "Ao anatin’izao fankalazana ny 25 taonan’ny sampana izao dia efa nisy ny tsangambato izay natao dia ny nitondra ny ankizy nilasy tany Mahajanga sy ny tsangambato hita maso izay mipetraka ao amin’ny fiangonana.",
          "Araka ny fandaminan’ny fiangonana dia tsy nofaranana ny taom-pankalazana noho izy nifanojo tamin’ity fankalazana taon-jobily faha-150 ity.",
        ],
      },
    ],
    verse: { text: "Mandehana amin’izao herinao izao, aza menatra ny ho vavolombelon’i Jesoa Kristy.", ref: "Mpitsara 6:14 ; II Tim 1:8a" },
    photos: [{ f: "sampati-1" }, { f: "sampati-2" }, { f: "sampati-3" }, { f: "sampati-4" }, { f: "sampati-5" }, { f: "sampati-6" }, { f: "sampati-7" }, { f: "sampati-8" }, { f: "sampati-9" }],
  },
  {
    slug: "svm-rf",
    code: "SVM/RF",
    title: "Sampana Vokovokomanga",
    year: 2001,
    founded: "2001",
    blocks: [
      { h: "Ireo namorona", ul: ["RAZAFINDRAKOTO Jean Robert", "RATREMA René", "RAMARIARISOA Odette", "RAMIADANA Pauline Josiane", "RAKOTONDRANAIVO Louis", "ANDRIAMAHEFAJAONA Johnson", "ANDRIANARIMINO Spindler", "MILIJAONA", "BERNARDIN"] },
      { h: "Taon-jobily na fankalazana efa nandalovana", p: ["Faha-10 taona RF: nanao tsangambato fanorenana fiangonana tany TSANGAMBATO BETSIZARAINA Mahanoro, synodamparitany faha-32 (krifata), ny taona 2015-2016."] },
      {
        h: "Fanamarihana manokana",
        p: [
          "Ny sampana Vokovokomanga dia manana Rantsana Fanantenana, ivondronan’ny ankizy sy tanora beazina. Manana ivon-toerana fanabeazana (atelier) koa.",
          "Taon-jobily fahafahana: nanangana ny “ivon-toerana fihainoana (centre d’écoute) HYSOPA” ity taona 2023 ity ho an’ny SVM, ho an’ireo olona maniry ny ho afaka.",
        ],
      },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Ny Filoha", "RAKOTONIRINA Ny Hasina Irina"], ["Filoha mpanampy", "MBOLATIANA Georgia"], ["Filoha mpanampy", "RASOAMALALA Noeline Marie Odette"], ["Mpitantsoratra PV", "RAHARIJAONA Herizo Laurio Francesca"], ["Mpitahiry vola", "ANDRIARIMANANA Mamisoa Elisa"], ["Mpitantsoratry ny vola", "ANDRIANATOANDRO Fenomanana Aina"], ["Mpanolontsaina", "RAKOTONDRASOA Benjamin"], ["Mpikambana", "manodidina 60 isa"]],
      },
    ],
    verse: { text: "Ho taon-jobily hitondra fanafahana ho an’ny Kristiana voafatotra rehetra. “Koa raha ny Zanaka no hahafaka anareo, dia ho afaka tokoa ianareo.”", ref: "Jaona 8:36" },
    photos: [
      { f: "svm-1", cap: "Ivon-toerana fihainoana (centre d’écoute) HYSOPA, ho an’ireo olona maniry ny ho afaka" },
      { f: "svm-2" },
      { f: "svm-3" },
      { f: "svm-4" },
      { f: "svm-5", cap: "RF Sport: tompondakan’ny SPAA10 tamin’ny taranja basket ny RF Antanetibe Fitiavana, taona 2007" },
      { f: "svm-6" },
      { f: "svm-7" },
      { f: "svm-8" },
      { f: "svm-9" },
      { f: "svm-10" },
      { f: "svm-11" },
      { f: "svm-12", cap: "Fanorenana ny fiangonana Tsangambato Betsizaraina Mahanoro, ny taona 2016" },
    ],
  },
  {
    slug: "vfl",
    code: "VFL",
    title: "VFL",
    year: 1999,
    founded: "23 Mey 1999",
    blocks: [
      { h: "Ireo namorona", ul: ["RABENANDRIANINA Charles sy RAVAOARIMALALA Marthe", "RAZANADRASOA RASAMIMANANA Joséphine", "RASAMIMANANA Onja", "RATOVONANAHARY Diem Donna", "RAZAFIMAHEFA Livaniaina"] },
      { h: "Taon-jobily na fankalazana efa nandalovana", ul: ["2009: faha-10 taona", "2015: faha-15 taona", "2021: faha-20 taona"] },
      {
        h: "Fanamarihana manokana",
        ul: ["Mivory in-2 isam-bolana, dia ny faha-2 amin’ny volana (alahady faha-2) sy faha-4 (alahady faha-4).", "Misy ny fidiram-bola maharitra (fiompiana akoho fakana nofo).", "Manao asa vavolombelona isan-taona any “DIDIPOITRA FAOBE”."],
      },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Ny Filoha", "RAVOMIALY Rita"], ["Mpikambana", "53 isa (47 mianadahy)"], ["Birao", "RAVAOARIVELO Norosoa Evelyne"], ["Birao", "RANDRIAMAMISOA Rabenatoandro"], ["Birao", "RAVAOARIMALALA Mamisoa Hortense"], ["Birao", "RAKOTOMAMONJY Ihoby"], ["Birao", "RANDRIAMANARIVO Aimé"], ["Mpanolontsaina", "RAKOTONDRASOA Benjamin"]],
      },
    ],
    verse: { text: "Ho taona zina ny taon-jobily. Ho taonam-pifankatiavan’ny Kristiana.", ref: "I Kor 15:58" },
    photos: [{ f: "vfl-1" }],
  },
  {
    slug: "vas",
    code: "VAS",
    title: "Vaomiera Asa Sosialy",
    year: 2014,
    founded: "16 Febroary 2014",
    blocks: [
      { h: "Ireo namorona", ul: ["Pasteur RANDRIANOELINA RANDRIANTSEHENO Hanitra", "RAJAONSON Vololona"] },
      { h: "Fanamarihana manokana", p: ["Natsangana ny VAS satria marobe ireo mila vonjy manantona ny fiangonana. Nanao antso teto anivon’ny Kristiana izay vonona hanohana sy hifanampy amin’ny asa. Nampandalovina ny mpihevi-draharaha ary natsangana ny birao. Isaorana ny Tompo fa mandroso ny asan’ny fiangonana (VAS)."] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Ny Filoha", "RAZANAKOTO Misasoa"], ["Filoha mpanampy", "RASOARIMBOLA Fenosoa"], ["Mpitantsoratra PV", "RAZAFINDRAMANANA Marie Jeanne"], ["Mpitantsoratra PV", "RAZAIHARISOA Bodo Voahangy"], ["Mpitam-bola", "RAVONISOLO Zafisoa"], ["Mpitantsoratry ny vola", "MBOLATIANA Georgia"], ["Mpanolo-tsaina", "RANALISON Hanta Ginette"], ["Mpanolo-tsaina", "RANDRIANARISOA Jean Louis Gilbert"], ["Mpikambana", "35 isa"]],
      },
    ],
    photos: [{ f: "vas-1" }],
  },
  {
    slug: "fmk",
    code: "FMK",
    title: "Fikambanan’ny Mpitoriteny sy Katekista",
    year: 2016,
    founded: "18 Septambra 2016",
    blocks: [
      { h: "Ireo namorona", ul: ["Pasteur Hanitra RANDRIANOELINA", "Katekista Georges RAKOTONDRAHASY", "Katekista Ernest RAZAFINDRATSIMBA"] },
      { h: "Taon-jobily na fankalazana efa nandalovana", p: ["Fankalazana ny faha-5 taona nijoroana: 30 Oktobra 2022 no nankalazana noho ny valan’aretina CORONA, nihidy matetika ny fiangonana."] },
      { h: "Fanamarihana manokana", p: ["Ny taona 2022 dia nataon’ny synodamparitany andrefana SPAA10 ho FMK/VF ny anarany, izany hoe miampy ny vita fiofanana."] },
      {
        h: "Ankehitriny, ireo mpikambana nahatratra ny taon-jobily faha-150",
        kv: [["Ny Filoha", "RAKOTONDRAHASY Georges (katekista)"], ["Mpikambana", "miisa 30"], ["Birao", "RAKOTONIRINA Jean Michel"], ["Birao", "RANDRIAMANANJARA Livaniaina"], ["Birao", "RAZAFINDRAHETY Tantely"], ["Birao", "RAKOTONIRINA Mamitiana"], ["Birao", "RANDRIANARISOA Jean Louis Gilbert"]],
      },
    ],
    verse: { text: "Misaotra an’Andriamanitra isika rehetra fa mbola velon’aina nahatratra izao taona faha-150 izao. Ny tsangambato dia toriteny velona ho antsika sy tantara mipetraka ho an’ny taranaka." },
    photos: [{ f: "fmk-1" }, { f: "fmk-2" }, { f: "fmk-3" }],
  },
];

export const bySlug = Object.fromEntries(sampanaPages.map((p) => [p.slug, p]));
