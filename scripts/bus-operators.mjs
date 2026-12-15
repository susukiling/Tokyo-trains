// 関東圏のバス事業者候補（ODPT: odpt.Operator:<id>）
//
// verified: true  … 公開資料（ODPTカタログ／チャレンジ協力事業者一覧／過去のAPI利用例など）で
//                   IDまたは事業者の存在を確認できたもの
// verified: false … IDが未検証の候補。データ生成時に問い合わせて、返ってこなければ
//                   診断ログ（bus/data/index.json の diagnostics）に「取得できず」として残るだけで、
//                   サイトには表示されない。IDが分かったらここを直す。
//
// prefectures はその事業者が主に走る都県（絞り込み用。県境を越える路線もある）。

export const OPERATORS = [
  // ---- 東京 ----
  { id: 'Toei', name: '都営バス（東京都交通局）', prefectures: ['東京'], verified: true },
  { id: 'KantoBus', name: '関東バス', prefectures: ['東京'], verified: true },
  { id: 'KeioBus', name: '京王バス（京王電鉄バス）', prefectures: ['東京', '神奈川'], verified: true },
  { id: 'SeibuBus', name: '西武バス', prefectures: ['東京', '埼玉'], verified: true },
  { id: 'TokyuBus', name: '東急バス', prefectures: ['東京', '神奈川'], verified: true },
  { id: 'OdakyuBus', name: '小田急バス', prefectures: ['東京', '神奈川'], verified: true },
  { id: 'NishiTokyoBus', name: '西東京バス', prefectures: ['東京'], verified: true },
  { id: 'TobuBus', name: '東武バス', prefectures: ['東京', '埼玉', '千葉', '栃木'], verified: false }, // データセット存在は確認、ID綴り未確認,
  { id: 'KokusaiKogyo', name: '国際興業バス', prefectures: ['東京', '埼玉'], verified: false },
  { id: 'JRBusKanto', name: 'JRバス関東', prefectures: ['東京', '茨城', '栃木', '群馬', '千葉'], verified: true },
  { id: 'KeiseiBus', name: '京成バス', prefectures: ['東京', '千葉'], verified: false },
  { id: 'HitachiAutomobileTransportation', name: '日立自動車交通', prefectures: ['東京'], verified: true },
  { id: 'OshimaBus', name: '大島バス', prefectures: ['東京'], verified: false },

  // ---- 神奈川 ----
  { id: 'YokohamaMunicipal', name: '横浜市営バス（横浜市交通局）', prefectures: ['神奈川'], verified: true },
  { id: 'TransportationBureau_CityOfKawasaki', name: '川崎市バス（川崎市交通局）', prefectures: ['神奈川'], verified: true },
  { id: 'Kanachu', name: '神奈川中央交通', prefectures: ['神奈川', '東京'], verified: false },
  { id: 'KanagawaChuoKotsu', name: '神奈川中央交通（別ID候補）', prefectures: ['神奈川', '東京'], verified: false },
  { id: 'SotetsuBus', name: '相鉄バス', prefectures: ['神奈川'], verified: false }, // チャレンジ2026協力事業者、ID綴り未確認,
  { id: 'KeikyuBus', name: '京浜急行バス（京急バス）', prefectures: ['神奈川', '東京'], verified: false },
  { id: 'KawasakiTsurumiRinkoBus', name: '川崎鶴見臨港バス', prefectures: ['神奈川'], verified: true },

  // ---- 千葉 ----
  { id: 'KeiseiTransitBus', name: '京成バス千葉ウエスト（旧・京成トランジットバス）', prefectures: ['千葉', '東京'], verified: true }, // 実IDは旧名のままの可能性大
  { id: 'KeiseiBusChibaCentral', name: '京成バス千葉セントラル', prefectures: ['千葉'], verified: false }, // ID綴り未確認
  { id: 'AkihaBusService', name: '秋葉バスサービス', prefectures: ['千葉'], verified: true },
  { id: 'ChibaChuoBus', name: '千葉中央バス', prefectures: ['千葉'], verified: false },
  { id: 'KominatoRailway', name: '小湊鐵道（バス）', prefectures: ['千葉'], verified: false },

  // ---- 埼玉 ----
  { id: 'KokusaiKogyoBus', name: '国際興業バス（別ID候補）', prefectures: ['埼玉', '東京'], verified: false },

  // ---- 茨城 ----
  { id: 'IbarakiKotsu', name: '茨城交通', prefectures: ['茨城'], verified: false },
  { id: 'TsukubaKankoKotsu', name: 'つくば観光交通', prefectures: ['茨城'], verified: false },
  { id: 'HitachiDentetsuKotsu', name: '日立電鉄交通サービス', prefectures: ['茨城'], verified: false },
  { id: 'JuoBus', name: '十王自動車', prefectures: ['茨城'], verified: true },

  // ---- 栃木 ----
  { id: 'KantoJidosha', name: '関東自動車', prefectures: ['栃木'], verified: false },

  // ---- 群馬 ----
  { id: 'NipponChuoBus', name: '日本中央バス', prefectures: ['群馬'], verified: true },
  { id: 'Kan_etsuTransportation', name: '関越交通', prefectures: ['群馬'], verified: true },
  { id: 'GunmaBus', name: '群馬バス', prefectures: ['群馬'], verified: true },
  { id: 'GunmachuoBus', name: '群馬中央バス', prefectures: ['群馬'], verified: true },
  { id: 'JoshinKankoBus', name: '上信観光バス', prefectures: ['群馬'], verified: true },
  { id: 'NagaiTransportation', name: '永井運輸', prefectures: ['群馬'], verified: true },
];

export const PREFECTURES = ['東京', '神奈川', '千葉', '埼玉', '茨城', '栃木', '群馬'];
