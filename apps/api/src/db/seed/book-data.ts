// Passages du livre « Tantaran’ny FJKM Antanetibe Fitiavana, 1873–2023 » absents des prototypes, recopiés tels quels
// (pages 3, 4, 46–58 et 85). Seuls les retours à la ligne de la mise en page sont retirés ; les coquilles du livre sont
// conservées et se corrigent dans le back office ou ici avec l'accord du référent contenu.

export const BOOK = {
  foreword: {
    paragraphs: [
      'Fifaliana ho ahy RAZAFIARIZAKA Roland, mpitandrina , ny manolotra izao boky izao ho rakitra ny tahirin’ny tantaran’ny fiangonana noho ny fahatanterahin’izao fankalazana an’Andriamanitra noho ny faha 150 taonan’ny fiangonana izao.',
      'Làlana nolalovana, fiainana niainana, nifamadibadika ny zava-misy, tao ny tsara nahafaly, etsy andaniny nisesy ny fahasahiranana sy ny fahoriana, ametrahana hafatra ny hanoritana làlana vaovao indray ho amin’ny 150 taona manaraka.',
      'Andeha atao dian-tana ny fiainana, todihana ny lasa, atrehina ny ankehitriny, banjinina ny ho avy.',
    ],
    verses: [
      { text: 'Misaora an’i Jehovah ry fanahiko; ary izay rehetra ato anatiko, misaora ny anarany masina', ref: 'Salamo 103:1' },
      { text: 'Ary indro Izaho momba anareo mandrakariva ambarapahatongan’ny fahataperan’izao tontolo izao.', ref: 'Matio 28:20b' },
    ],
    by: 'RAZAFIARIZAKA Roland',
    role: 'Ny mpitandrina',
  },
  authorNote: {
    paragraphs: [
      'Ry Havana, faly miarahaba anao amin’ny anaran’ny Tompo tratr’izao taon- jobily izao !',
      'Miala tsiny aminareo zokibe toa ray raha misalovana manoratra eo anatrehanareo zoky, fa adidy nomena ka dia raisina am-panetrehantena.',
      'Tsy noho izaho fa noho ny nanomezan’ny Tompo fifandraisana manokana tamin’ireto Raiamandreny namela tantara ireto dia indro raketina an-tsoratra izany:',
    ],
    elders: [
      'RAKOTOMANGA I : 1886-1964 (Dadabe)',
      'RATOVELO: 1879 – 1975 (Dadabe)',
      'RAZAFINDRAKOTO Alphonse: 1915- 1986 (Mpitandrina)',
      'RAZANAJANDRY Victoire: 1922 – 2000 (Mama)',
    ],
    closing: [
      'Tsy ny tonga lafatra, na ny tsy misy tomika satria tsy izay rehetra niseho, no voatantara; ary tsy izay rehetra voatantara no voasoratra.',
      'Ka hoy aho hoe: Aleo voarakitra an-tsoratra azo hitsina toy izay avalon’ny mpitantara miaraka aminy tsy hita hosamborina intsony …',
      'Misaotra anao amin’ny anaran’ny Tompo !',
    ],
    by: 'RAZAFINDRAKOTO Jean Robert',
    role: 'Ny Mpanoratra',
  },
  organ: {
    verse: { text: 'Midera Azy amin’ny zava-maneno tendrena sy ny sodina', ref: 'Sal 150: 4b' },
    paragraphs: [
      'Arak’io Salamo io dia niezaka ny fiangonana mba hanana zava- maneno fara faha-keliny, ka tsy nijanona teo amin’ny fananana ilay “harmonia” taloha, fa tsy mahasehaka ny efitranon’ny fiangonana io, ka dia nitarika ny tanora, teo amin’ny hananana Orgue Electrique.',
      'Ary dia niara-nientana ny fiangonana ny ahazoana orgue.',
      'Dia azo soamantsara ity zava-maneno ity ny taona 1985 ho enti-midera ny Tompo.',
      'Nisy fahasimbana ilay orgue ka dia nividy synthetiseur tamin’ny taona 2010 .',
      '… Fa apetraka amin’ny Tompo ny mba hananan’ny fiangonana Antanetibe Orgue tuyaux ho fiderana Azy! Amen',
    ],
  },
  /** Versets du jubilé du SLK (page 58) que le prototype n'avait pas repris. */
  slkVerses: [
    { text: 'Miadia ny asy tsaran’ny finoana, hàzony ny fiainana mandrakizay', ref: 'I Tim 6:12' },
    { text: 'Fa raha izaho sy ny ankohonako kosa, dia hanompo an’i Jehovah izahay', ref: 'Josoa 24:15b' },
  ],
} as const;
