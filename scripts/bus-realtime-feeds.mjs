// 関東圏バスのGTFS-RTフィード候補（trip_update=遅延 / vehicle=位置）
//
// sources: 取得を試す順番。
//   'public'    … https://api-public.odpt.org/api/v4/gtfs/realtime/<feed>（キー不要）
//   'standard'  … https://api.odpt.org/api/v4/gtfs/realtime/<feed>?acl:consumerKey=ODPT_TOKEN
//   'challenge' … https://api-challenge.odpt.org/api/v4/gtfs/realtime/<feed>?acl:consumerKey=ODPT_CHALLENGE_TOKEN
//
// verified: true  … フィード名を公開資料で確認、または実測で200を確認したもの
// verified: false … 命名規則からの推測候補。取得できなければ診断（bus-delay.json の
//                   diagnostics）に理由が残るだけで、ボードには表示されない。
//                   Actions初回実行の診断を見て、ここを直していく。
//
// 2026-12-15 ローカル実測（キー不要）: 群馬バス・関越交通・群馬中央バス・上信観光バス・永井運輸・
// 京成バス千葉ウエスト・清瀬市きよバスは public で200・protobuf確認（上信は取得時0件）。
//
// staticGtfs: 系統名・行先・バス停名の対応表を作る静的GTFSの取得先（任意）。
//   省略時は sources の先頭で files/odpt/<id>/AllLines.zip?date=current を試す。
//   形式は [{source, path}] の候補リスト（先に成功したものを使う）。

export const REALTIME_OPERATORS = [
  // ---- 東京 ----
  { id: 'Toei', name: '都営バス（東京都交通局）', prefectures: ['東京'],
    // 単一フィード（VehiclePositionのみ・trip_updateなし）。遅延は取れず位置のみ。
    tripFeed: null, vehicleFeed: 'ToeiBus',
    sources: ['public'], verified: true,
    staticGtfs: [{ source: 'public', path: 'files/Toei/data/ToeiBus-GTFS.zip' }] },
  { id: 'KantoBus', name: '関東バス', prefectures: ['東京'],
    tripFeed: 'odpt_KantoBus_AllLines_trip_update', vehicleFeed: 'odpt_KantoBus_AllLines_vehicle',
    sources: ['standard'], verified: true },
  { id: 'KeioBus', name: '京王バス（京王電鉄バス）', prefectures: ['東京', '神奈川'],
    tripFeed: 'odpt_KeioBus_AllLines_trip_update', vehicleFeed: 'odpt_KeioBus_AllLines_vehicle',
    sources: ['standard'], verified: true },
  { id: 'SeibuBus', name: '西武バス', prefectures: ['東京', '埼玉'],
    tripFeed: 'SeibuBus_trip_update', vehicleFeed: 'SeibuBus_vehicle',
    sources: ['standard'], verified: true,
    staticGtfs: [{ source: 'standard', path: 'files/SeibuBus/data/SeibuBus-GTFS.zip' }] },
  { id: 'TokyuBus', name: '東急バス', prefectures: ['東京', '神奈川'],
    tripFeed: 'odpt_TokyuBus_AllLines_trip_update', vehicleFeed: 'odpt_TokyuBus_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },
  { id: 'OdakyuBus', name: '小田急バス', prefectures: ['東京', '神奈川'],
    tripFeed: 'odpt_OdakyuBus_AllLines_trip_update', vehicleFeed: 'odpt_OdakyuBus_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },
  { id: 'NishiTokyoBus', name: '西東京バス', prefectures: ['東京'],
    tripFeed: 'odpt_NishiTokyoBus_NTBus_trip_update', vehicleFeed: 'odpt_NishiTokyoBus_NTBus_vehicle',
    sources: ['standard'], verified: true,
    staticGtfs: [{ source: 'standard', path: 'files/odpt/NishiTokyoBus/NTBus.zip?date=current' }] },
  { id: 'TobuBus', name: '東武バス', prefectures: ['東京', '埼玉', '千葉', '栃木'],
    tripFeed: 'odpt_TobuBus_AllLines_trip_update', vehicleFeed: 'odpt_TobuBus_AllLines_vehicle',
    sources: ['challenge', 'standard'], verified: false },
  { id: 'KokusaiKogyoBus', name: '国際興業バス', prefectures: ['埼玉', '東京'],
    tripFeed: 'odpt_KokusaiKogyoBus_AllLines_trip_update', vehicleFeed: 'odpt_KokusaiKogyoBus_AllLines_vehicle',
    sources: ['challenge', 'standard'], verified: false },
  { id: 'JRBusKanto', name: 'JRバス関東', prefectures: ['東京', '茨城', '栃木', '群馬', '千葉'],
    tripFeed: 'odpt_JRBusKanto_AllLines_trip_update', vehicleFeed: 'odpt_JRBusKanto_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },

  // ---- 神奈川 ----
  { id: 'YokohamaMunicipal', name: '横浜市営バス（横浜市交通局）', prefectures: ['神奈川'],
    tripFeed: 'YokohamaMunicipalBus_trip_update', vehicleFeed: 'YokohamaMunicipalBus_vehicle',
    sources: ['standard'], verified: true,
    staticGtfs: [
      { source: 'standard', path: 'files/odpt/YokohamaMunicipal/AllLines.zip?date=current' },
      { source: 'standard', path: 'files/YokohamaMunicipal/data/YokohamaMunicipalBus-GTFS.zip' },
      { source: 'standard', path: 'files/odpt/YokohamaMunicipalBus/AllLines.zip?date=current' },
    ] },
  { id: 'TransportationBureau_CityOfKawasaki', name: '川崎市バス（川崎市交通局）', prefectures: ['神奈川'],
    tripFeed: 'odpt_TransportationBureau_CityOfKawasaki_AllLines_trip_update',
    vehicleFeed: 'odpt_TransportationBureau_CityOfKawasaki_AllLines_vehicle',
    sources: ['standard'], verified: true },
  { id: 'Kanachu', name: '神奈川中央交通', prefectures: ['神奈川', '東京'],
    tripFeed: 'odpt_Kanachu_AllLines_trip_update', vehicleFeed: 'odpt_Kanachu_AllLines_vehicle',
    sources: ['challenge', 'standard'], verified: false },
  { id: 'SotetsuBus', name: '相鉄バス', prefectures: ['神奈川'],
    tripFeed: 'odpt_SotetsuBus_AllLines_trip_update', vehicleFeed: 'odpt_SotetsuBus_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },
  { id: 'KeikyuBus', name: '京浜急行バス（京急バス）', prefectures: ['神奈川', '東京'],
    tripFeed: 'odpt_KeikyuBus_AllLines_trip_update', vehicleFeed: 'odpt_KeikyuBus_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },
  { id: 'KawasakiTsurumiRinkoBus', name: '川崎鶴見臨港バス', prefectures: ['神奈川'],
    tripFeed: 'odpt_KawasakiTsurumiRinkoBus_AllLines_trip_update',
    vehicleFeed: 'odpt_KawasakiTsurumiRinkoBus_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },

  // ---- 千葉 ----
  { id: 'KeiseiTransitBus', name: '京成バス千葉ウエスト', prefectures: ['千葉', '東京'],
    tripFeed: 'odpt_KeiseiTransitBus_AllLines_trip_update', vehicleFeed: 'odpt_KeiseiTransitBus_AllLines_vehicle',
    sources: ['public', 'standard', 'challenge'], verified: true },
  { id: 'KeiseiBusChibaCentral', name: '京成バス千葉セントラル', prefectures: ['千葉'],
    tripFeed: 'odpt_KeiseiBusChibaCentral_AllLines_trip_update',
    vehicleFeed: 'odpt_KeiseiBusChibaCentral_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },
  // 本八幡北口（市川営業所 本11/本31等）の探査プローブ。
  // ODPTカタログの京成バス関連は塩浜営業所分（KeiseiTransitBus）のみで、
  // 市川営業所分のデータセットは確認できていない（2026-12-15調査）。
  // 命名推測で叩き、結果は diagnostics に残す。取れればボードにも出る。
  { id: 'KeiseiBusChibaWestProbe', name: '京成バス千葉ウエスト（市川営業所・探査）', prefectures: ['千葉'],
    tripFeed: 'odpt_KeiseiBusChibaWest_AllLines_trip_update',
    vehicleFeed: 'odpt_KeiseiBusChibaWest_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },
  { id: 'KeiseiBusProbe', name: '京成バス（探査）', prefectures: ['千葉', '東京'],
    tripFeed: 'odpt_KeiseiBus_AllLines_trip_update',
    vehicleFeed: 'odpt_KeiseiBus_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },

  // ---- 茨城・栃木 ----
  { id: 'IbarakiKotsu', name: '茨城交通', prefectures: ['茨城'],
    tripFeed: 'odpt_IbarakiKotsu_AllLines_trip_update', vehicleFeed: 'odpt_IbarakiKotsu_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },
  { id: 'KantoJidosha', name: '関東自動車', prefectures: ['栃木'],
    tripFeed: 'odpt_KantoJidosha_AllLines_trip_update', vehicleFeed: 'odpt_KantoJidosha_AllLines_vehicle',
    sources: ['standard', 'challenge'], verified: false },

  { id: 'KiyoseCity', name: '清瀬市コミュニティバス（きよバス）', prefectures: ['東京'],
    tripFeed: 'odpt_KiyoseCity_KiyoBus_trip_update', vehicleFeed: 'odpt_KiyoseCity_KiyoBus_vehicle',
    sources: ['public'], verified: true,
    staticGtfs: [{ source: 'public', path: 'files/odpt/KiyoseCity/KiyoBus.zip?date=current' }] },

  // ---- 群馬（キー不要フィードを実測確認） ----
  { id: 'GunmaBus', name: '群馬バス', prefectures: ['群馬'],
    tripFeed: 'odpt_GunmaBus_AllLines_trip_update', vehicleFeed: 'odpt_GunmaBus_AllLines_vehicle',
    sources: ['public'], verified: true },
  { id: 'Kan_etsuTransportation', name: '関越交通', prefectures: ['群馬'],
    tripFeed: 'odpt_Kan_etsuTransportation_AllLines_trip_update',
    vehicleFeed: 'odpt_Kan_etsuTransportation_AllLines_vehicle',
    sources: ['public'], verified: true },
  { id: 'GunmachuoBus', name: '群馬中央バス', prefectures: ['群馬'],
    tripFeed: 'odpt_GunmachuoBus_AllLines_trip_update', vehicleFeed: 'odpt_GunmachuoBus_AllLines_vehicle',
    sources: ['public', 'standard', 'challenge'], verified: true },
  { id: 'NipponChuoBus', name: '日本中央バス', prefectures: ['群馬'],
    tripFeed: 'odpt_NipponChuoBus_AllLines_trip_update', vehicleFeed: 'odpt_NipponChuoBus_AllLines_vehicle',
    sources: ['public', 'standard', 'challenge'], verified: false },
  { id: 'JoshinKankoBus', name: '上信観光バス', prefectures: ['群馬'],
    tripFeed: 'odpt_JoshinKankoBus_AllLines_trip_update', vehicleFeed: 'odpt_JoshinKankoBus_AllLines_vehicle',
    sources: ['public', 'standard', 'challenge'], verified: true },
  { id: 'NagaiTransportation', name: '永井運輸', prefectures: ['群馬'],
    tripFeed: 'odpt_NagaiTransportation_AllLines_trip_update',
    vehicleFeed: 'odpt_NagaiTransportation_AllLines_vehicle',
    sources: ['public', 'standard', 'challenge'], verified: true },
];
