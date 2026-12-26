// ODPTの路線ID末尾 → このアプリの路線ID
export const JR_MAP = {
  Yamanote: 'jr-yamanote', KeihinTohokuNegishi: 'jr-keihin-tohoku', SaikyoKawagoe: 'jr-saikyo', Kawagoe: 'jr-saikyo',
  ChuoRapid: 'jr-chuo-rapid', ChuoSobuLocal: 'jr-chuo-sobu', SobuRapid: 'jr-sobu-rapid', JobanRapid: 'jr-joban-rapid',
  JobanLocal: 'jr-joban-local', ShonanShinjuku: 'jr-shonan-shinjuku', Takasaki: 'jr-takasaki', Utsunomiya: 'jr-utsunomiya',
  Tokaido: 'jr-tokaido', Yokosuka: 'jr-yokosuka', Nambu: 'jr-nambu', Yokohama: 'jr-yokohama', Keiyo: 'jr-keiyo',
  Musashino: 'jr-musashino', Ome: 'jr-ome', Itsukaichi: 'jr-itsukaichi', Hachiko: 'jr-hachiko', Tsurumi: 'jr-tsurumi', Sagami: 'jr-sagami',
  // 千葉方面(運行情報・列車時刻表はチャレンジJSONに含まれる。列車位置は対象外)
  // 成田線支線は駅順が本線と競合しないよう別IDにする
  Sobu: 'jr-sobu-main', Narita: 'jr-narita', NaritaAbikoBranch: 'jr-narita-abiko',
  NaritaAirportBranch: 'jr-narita-airport', Uchibo: 'jr-uchibo', Sotobo: 'jr-sotobo',
  Kururi: 'jr-kururi', Togane: 'jr-togane', Kashima: 'jr-kashima',
};

export const INFO_MAP = {
  Kameido: 'tobu-kameido', Isesaki: 'tobu-isesaki', TobuSkytree: 'tobu-isesaki', Sano: 'tobu-sano', Daishi: 'tobu-daishi', Utsunomiya: 'tobu-utsunomiya',
  Koizumi: 'tobu-koizumi', KoizumiBranch: 'tobu-koizumi', Nikko: 'tobu-nikko', Tojo: 'tobu-tojo', TobuUrbanPark: 'tobu-noda', Kiryu: 'tobu-kiryu',
  Ogose: 'tobu-ogose', Kinugawa: 'tobu-kinugawa', TobuSkytreeBranch: 'tobu-isesaki',
  'YokohamaMunicipal.Blue': 'yokosub-blue', 'YokohamaMunicipal.Green': 'yokosub-green',
  Toyoko: 'tokyu-toyoko', Meguro: 'tokyu-meguro', TokyuShinYokohama: 'tokyu-shinyokohama', DenEnToshi: 'tokyu-denentoshi', Oimachi: 'tokyu-oimachi',
  Ikegami: 'tokyu-ikegami', TokyuTamagawa: 'tokyu-tamagawa', Setagaya: 'tokyu-setagaya', Kodomonokuni: 'tokyu-kodomonokuni',
  Keio: 'keio-main', KeioNew: 'keio-new', Inokashira: 'keio-inokashira', Sagamihara: 'keio-sagamihara', Keibajo: 'keio-keibajo', Dobutsuen: 'keio-dobutsuen', Takao: 'keio-takao',
};
