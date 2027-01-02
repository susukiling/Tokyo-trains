// 小規模事業者の運賃(大人普通運賃)。ODPTに運賃データが無い会社を、
// 各社公式運賃表の運賃額(事実)から自前のデータ構造で再現する。
// 表の見た目・文章は転載せず、営業キロと運賃帯/駅間額だけを持つ。
// 出典URLと確認日は各社の src に記録(2027-01-02確認)。
//
// 形式:
//  km: [[駅名, 累計営業キロ], ...] と bands: [[上限キロ, きっぷ, IC], ...]
//      ceil:true は乗車キロ1km未満切上げで帯を引く。ICが null はIC運賃なし。
//  via: 分岐駅名。kmがその駅からの距離で、反対側同士は和で距離を出す(千葉都市モノレール)。
//  matrix: 駅順と上三角の運賃行列(きっぷ=IC、または [きっぷ,IC] の組)。
//  flat: 全線均一 [きっぷ, IC]。
const F = (src, o) => ({ src, ...o });
export const SMALL_FARES = {
  // 東葉高速鉄道 https://www.toyokosoku.co.jp/ticket/regular , /ticket/iccard (2027-01-02確認)
  toyo: F('toyokosoku.co.jp/ticket/regular', { ceil: true,
    km: [['西船橋',0],['東海神',2.1],['飯山満',6.1],['北習志野',8.1],['船橋日大前',9.8],['八千代緑が丘',11.0],['八千代中央',13.8],['村上',15.2],['東葉勝田台',16.2]],
    bands: [[3,210,210],[5,300,293],[7,370,367],[9,440,440],[11,520,513],[14,580,576],[17,640,639]] }),
  // 埼玉高速鉄道 https://www.s-rail.co.jp/ticket/info/ (2027-01-02確認、きっぷ=IC)
  srr: F('s-rail.co.jp/ticket/info', { ceil: true,
    km: [['赤羽岩淵',0],['川口元郷',2.4],['南鳩ヶ谷',4.3],['鳩ヶ谷',5.9],['新井宿',7.5],['戸塚安行',10.0],['東川口',12.2],['浦和美園',14.6]],
    bands: [[3,210,210],[5,270,270],[7,310,310],[9,350,350],[11,400,400],[13,440,440],[15,480,480]] }),
  // 横浜高速鉄道みなとみらい線 https://www.mm21railway.co.jp/info/ticket.html (2027-01-02確認、バリアフリー料金10円内包)
  mm21: F('mm21railway.co.jp/info/ticket.html', { ceil: true,
    km: [['横浜',0],['新高島',0.8],['みなとみらい',1.7],['馬車道',2.6],['日本大通り',3.2],['元町・中華街',4.1]],
    bands: [[3,200,193],[5,230,224]] }),
  // 東京モノレール https://www.tokyo-monorail.co.jp/tickets/pdf/yakkan_ryokaku.pdf (2027-01-02確認)
  // 駅名はアプリ体系(浜松町、第1・第2ターミナル統合。第1=17.0km/第2=17.8kmとも6区520/519)
  tokyomono: F('tokyo-monorail.co.jp 旅客営業規則', {
    km: [['浜松町',0],['天王洲アイル',4.0],['大井競馬場前',7.1],['流通センター',8.7],['昭和島',9.9],['整備場',11.8],['天空橋',12.6],['羽田空港第３ターミナル',14.0],['新整備場',16.2],['羽田空港第１・第２ターミナル',17.8]],
    bands: [[1.5,180,177],[4.5,230,229],[7.5,320,317],[10.5,390,388],[13.5,460,458],[17.8,520,519]] }),
  // 江ノ島電鉄 http://enoden.co.jp/common/images/train/pdf/passenger-business-rules_train_20251002.pdf (2027-01-02確認、きっぷ=IC)
  enoden: F('enoden.co.jp 旅客営業規則', { ceil: true,
    km: [['藤沢',0],['石上',0.6],['柳小路',1.2],['鵠沼',1.9],['湘南海岸公園',2.7],['江ノ島',3.3],['腰越',3.9],['鎌倉高校前',4.7],['七里ヶ浜',5.6],['稲村ヶ崎',6.8],['極楽寺',7.6],['長谷',8.3],['由比ヶ浜',8.9],['和田塚',9.2],['鎌倉',10.0]],
    bands: [[2,200,200],[4,220,220],[7,260,260],[10,310,310]] }),
  // 千葉都市モノレール https://chiba-monorail.co.jp 旅客営業規則・運賃表 (2027-01-02確認)
  // kmは千葉からの距離。side: 1=1号線側(千葉みなと方面は負方向として扱うため符号付き)、
  // ここでは千葉を境に、1号線側を負、2号線側を正として、県庁前側(栄町〜県庁前)は
  // 1号線の続きなので正だが2号線とは千葉経由。branchで区別する。
  chibamono: F('chiba-monorail.co.jp 旅客営業規則', { via: '千葉',
    km: [['千葉みなと',1.5,'a'],['市役所前',0.7,'a'],['千葉',0,''],['栄町（千葉）',0.5,'b'],['葭川公園',1.0,'b'],['県庁前',1.7,'b'],
      ['千葉公園',1.1,'c'],['作草部',1.8,'c'],['天台',2.5,'c'],['穴川',3.4,'c'],['スポーツセンター',4.0,'c'],['動物公園',5.2,'c'],
      ['みつわ台',6.2,'c'],['都賀',7.7,'c'],['桜木',9.0,'c'],['小倉台',10.2,'c'],['千城台北',11.2,'c'],['千城台',12.0,'c']],
    bands: [[2,200,199],[3,220,220],[5,290,283],[7,340,335],[9,390,388],[11,430,430],[13,480,471],[14,520,513]] }),
  // 横浜シーサイドライン https://www.seasideline.co.jp/fare_ticket/fare_table/ (2027-01-02確認)
  seaside: F('seasideline.co.jp/fare_ticket/fare_table', {
    km: [['新杉田',0],['南部市場',1.3],['鳥浜',2.2],['並木北',2.8],['並木中央',3.5],['幸浦',4.3],['産業振興センター',5.0],['福浦',5.6],['市大医学部',6.3],['八景島',7.5],['海の公園柴口',8.1],['海の公園南口',8.8],['野島公園',9.6],['金沢八景',10.8]],
    bands: [[2,240,234],[4,270,265],[7,300,295],[11,320,316]] }),
  // 湘南モノレール http://www.shonan-monorail.co.jp/ticket/ (2027-01-02確認、2026-03-14改定、きっぷ=IC)
  shonanmono: F('shonan-monorail.co.jp/ticket', {
    stations: ['大船','富士見町','湘南町屋','湘南深沢','西鎌倉','片瀬山','目白山下','湘南江の島'],
    matrix: [[220,220,240,290,320,340,340],[220,220,260,290,320,320],[220,240,260,290,290],
      [240,240,260,260],[220,220,220],[220,220],[220]] }),
  // 埼玉新都市交通ニューシャトル https://www.new-shuttle.jp/ticket/pricelist/ (2027-01-02確認)
  shuttle: F('new-shuttle.jp/ticket/pricelist', {
    stations: ['大宮','鉄道博物館','加茂宮','東宮原','今羽','吉野原','原市','沼南','丸山','志久','伊奈中央','羽貫','内宿'],
    bandFare: { A:[190,189], B:[220,220], C:[260,251], D:[290,283], E:[330,325], F:[360,356] },
    matrix: ['AB BCC DDEE FFF'.replace(/ /g,''),'ABBCCCDDEEFF','AABBBCDDEE','AABBCCDD E'.replace(/ /g,''),
      'AABBCCDD','AABBCCD','AABCCD','ABBCC','ABBC','ABB','AB','A'] }),
  // 流鉄 http://www.ryutetsu.jp/fare.html (2027-01-02確認、IC運賃なし)
  ryutetsu: F('ryutetsu.jp/fare.html', {
    stations: ['馬橋','幸谷','小金城趾','鰭ヶ崎','平和台','流山'],
    matrix: [[140,150,190,220,220],[140,140,190,190],[140,150,150],[140,150],[140]], icNone: true }),
  // 山万ユーカリが丘線 https://town.yukarigaoka.jp/yukariline/fare/ (2027-01-02確認、全線均一、IC不可)
  yamaman: F('town.yukarigaoka.jp/yukariline/fare', {
    stations: ['ユーカリが丘','地区センター','公園','女子大','中学校','井野'], flat: [260, null] }),
  // 芝山鉄道 https://www.sibatetu.co.jp/schedule.html (2027-01-02確認、IC不可)
  shibayama: F('sibatetu.co.jp/schedule.html', {
    stations: ['東成田','芝山千代田'], flat: [220, null] }),
  // 舞浜リゾートライン https://www.tokyodisneyresort.jp/tdr/resortline/fare.html (2027-01-02確認、全線均一)
  disney: F('tokyodisneyresort.jp/tdr/resortline/fare.html', {
    stations: ['リゾートゲートウェイ・ステーション','東京ディズニーランド・ステーション','ベイサイド・ステーション','東京ディズニーシー・ステーション'],
    flat: [300, 300] }),
  // 小田急電鉄 https://www.odakyu.jp/ticket/about/ ほか公式資料 (2027-01-02確認)
  // 対キロ区間制、バリアフリー料金10円内包。kmは新宿起点累計、枝は分岐駅経由で通算。
  odakyu: F('odakyu.jp/ticket/about', { ceil: true,
    branches: { enoshima: 32.3, tama: 21.5 },
    km: [['新宿',0],['南新宿',0.8],['参宮橋',1.5],['代々木八幡',2.7],['代々木上原',3.5],['東北沢',4.2],['下北沢',4.9],
      ['世田谷代田',5.6],['梅ヶ丘',6.3],['豪徳寺',7.0],['経堂',8.0],['千歳船橋',9.2],['祖師ヶ谷大蔵',10.6],
      ['成城学園前',11.6],['喜多見',12.7],['狛江',13.8],['和泉多摩川',14.4],['登戸',15.2],['向ヶ丘遊園',15.8],
      ['生田',17.9],['読売ランド前',19.2],['百合ヶ丘',20.5],['新百合ヶ丘',21.5],['柿生',23.4],['鶴川',25.1],
      ['玉川学園前',27.9],['町田',30.8],['相模大野',32.3],['小田急相模原',34.7],['相武台前',36.9],['座間',39.2],
      ['海老名',42.5],['厚木',44.1],['本厚木',45.4],['愛甲石田',48.5],['伊勢原',52.2],['鶴巻温泉',55.9],
      ['東海大学前',57.0],['秦野',61.7],['渋沢',65.6],['新松田',71.8],['開成',74.3],['栢山',76.2],['富水',77.8],
      ['螢田',79.2],['足柄',80.8],['小田原',82.5],
      ['東林間',33.8,'enoshima'],['中央林間',35.3,'enoshima'],['南林間',36.8,'enoshima'],['鶴間',37.4,'enoshima'],
      ['大和',39.9,'enoshima'],['桜ヶ丘',42.1,'enoshima'],['高座渋谷',44.1,'enoshima'],['長後',46.3,'enoshima'],
      ['湘南台',48.1,'enoshima'],['六会日大前',49.6,'enoshima'],['善行',52.0,'enoshima'],['藤沢本町',53.6,'enoshima'],
      ['藤沢',55.4,'enoshima'],['本鵠沼',56.9,'enoshima'],['鵠沼海岸',58.2,'enoshima'],['片瀬江ノ島',59.9,'enoshima'],
      ['五月台',23.0,'tama'],['栗平',24.3,'tama'],['黒川',25.6,'tama'],['はるひ野',26.4,'tama'],
      ['小田急永山',28.3,'tama'],['小田急多摩センター',30.6,'tama'],['唐木田',32.1,'tama']],
    bands: [[3,140,136],[6,170,167],[9,200,199],[13,230,230],[17,270,261],[21,300,293],[25,330,324],
      [29,360,356],[33,390,387],[37,430,429],[41,480,472],[46,520,513],[51,560,555],[56,610,607],
      [61,650,649],[66,700,692],[71,750,743],[76,800,796],[81,850,848],[83,910,901]] }),
  // 北総鉄道 https://www.hokuso-railway.co.jp/railway/information.html ほか公式規則 (2027-01-02確認)
  hokuso: F('hokuso-railway.co.jp/railway/information.html', { ceil: true,
    km: [['京成高砂',0],['新柴又',1.3],['矢切',3.2],['北国分',4.7],['秋山',6.2],['東松戸',7.5],['松飛台',8.9],
      ['大町',10.4],['新鎌ヶ谷',12.7],['西白井',15.8],['白井',17.8],['小室',19.8],['千葉ニュータウン中央',23.8],
      ['印西牧の原',28.5],['印旛日本医大',32.3]],
    bands: [[3,190,188],[5,280,279],[7,330,330],[9,380,379],[11,430,427],[14,480,475],[17,550,546],
      [20,620,617],[23,670,669],[26,720,720],[29,770,768],[33,820,811]] }),
};
const norm = s => String(s || '').normalize('NFKC').replace(/ヶ/g, 'ケ').replace(/駅$/, '').trim();
// 小規模事業者の駅間運賃。引けなければ null(捏造しない)。
export function smallFare(co, a, b, stations = null) {
  if (co === 'keisei') return keiseiFare(a, b, stations);
  const t = SMALL_FARES[co]; if (!t || !a || !b) return null;
  const na = norm(a), nb = norm(b); if (na === nb) return null;
  if (t.flat) {
    const st = t.stations.map(norm);
    return st.includes(na) && st.includes(nb) ? { ticket: t.flat[0], ic: t.flat[1] } : null;
  }
  if (t.matrix) {
    const st = t.stations.map(norm), i = st.indexOf(na), j = st.indexOf(nb);
    if (i < 0 || j < 0) return null;
    const [x, y] = i < j ? [i, j] : [j, i];
    const v = t.matrix[x][y - x - 1]; if (v == null) return null;
    if (t.bandFare) { const f = t.bandFare[v]; return f ? { ticket: f[0], ic: f[1] } : null; }
    return { ticket: v, ic: t.icNone ? null : v };
  }
  const ka = t.km.find(([s]) => norm(s) === na), kb = t.km.find(([s]) => norm(s) === nb);
  if (!ka || !kb) return null;
  let d;
  if (t.via) { // 分岐駅経由: 同じ枝なら差、違う枝なら分岐駅までの和
    d = ka[2] && ka[2] === kb[2] ? Math.abs(ka[1] - kb[1]) : ka[1] + kb[1];
  } else if (t.branches && (ka[2] || kb[2])) { // 本線+支線(小田急): 分岐駅の累計キロ経由で通算
    const ja = ka[2] ? t.branches[ka[2]] : null, jb = kb[2] ? t.branches[kb[2]] : null;
    if (ka[2] && ka[2] === kb[2]) d = Math.abs(ka[1] - kb[1]);
    else if (ja != null && jb != null) d = (ka[1] - ja) + Math.abs(ja - jb) + (kb[1] - jb);
    else { const j = ja ?? jb; d = Math.abs(ka[1] - j) + Math.abs(kb[1] - j); }
  } else d = Math.abs(ka[1] - kb[1]);
  const key = t.ceil ? Math.ceil(d - 1e-9) : d;
  const band = t.bands.find(([max]) => key <= max + 1e-9);
  return band ? { ticket: band[1], ic: band[2] } : null;
}
export const smallFareStations = co => {
  if (co === 'keisei') return new Set(KEISEI_STATIONS.map(norm));
  const t = SMALL_FARES[co]; if (!t) return null;
  return new Set((t.stations || t.km.map(([s]) => s)).map(norm));
};

// ---- 京成電鉄 ----
// 公式駅別運賃表・ICカード乗車券取扱規則 (2027-01-02確認)。制度が4つに分かれ、
// 境界駅(千葉中央・京成津田沼・京成高砂)で打ち切って併算する。
// 本線等・千原線はバリアフリー料金10円込み。併算時は10円を1回だけ数える。
const K_BANDS = {
  main: [[3,150,146],[5,170,167],[10,200,199],[15,280,272],[20,340,335],[25,390,387],[30,450,450],
    [35,510,502],[40,560,555],[45,620,618],[50,690,681],[55,750,743],[60,800,796],[65,860,859],[70,920,912]],
  chihara: [[3,200,199],[5,270,261],[6,290,282],[7,310,303],[8,330,324],[9,340,335],[10,360,356],[11,380,377]],
  matsudo: [[5,170,167],[9,190,188],[13,210,209],[17,230,230],[22,260,252],[27,280,272]],
  accessA: [[3,210,210],[5,320,314],[7,390,388],[9,470,462],[11,530,524],[14,600,597],[17,660,660],
    [20,720,712],[23,770,765],[26,800,796],[29,830,828],[33,860,859],[37,900,891],[41,930,922],
    [45,960,953],[49,980,974],[52,1000,995]],
  accessB: [[3,190,188],[5,280,279],[7,330,330],[9,380,379],[11,430,427],[14,480,475],[17,550,546],
    [20,620,617],[23,670,669],[26,720,720],[29,770,768],[33,820,811]],
};
// [制度, [[駅名, 累計キロ], ...]]
const K_LINES = [
  ['main', [['京成上野',0],['日暮里',2.1],['新三河島',3.4],['町屋',4.3],['千住大橋',5.9],['京成関屋',7.3],
    ['堀切菖蒲園',8.8],['お花茶屋',9.9],['青砥',11.5],['京成高砂',12.7],['京成小岩',14.5],['江戸川',15.7],
    ['国府台',16.4],['市川真間',17.3],['菅野',18.2],['京成八幡',19.1],['鬼越',20.1],['京成中山',20.8],
    ['東中山',21.6],['京成西船',22.2],['海神',23.6],['京成船橋',25.1],['大神宮下',26.4],['船橋競馬場',27.2],
    ['谷津',28.2],['京成津田沼',29.7],['京成大久保',32.1],['実籾',34.0],['八千代台',36.6],['京成大和田',38.7],
    ['勝田台',40.3],['志津',42.1],['ユーカリが丘',43.2],['京成臼井',45.7],['京成佐倉',51.0],['大佐倉',53.0],
    ['京成酒々井',55.0],['宗吾参道',57.0],['公津の杜',58.6],['京成成田',61.2],['空港第２ビル',68.3],['成田空港',69.3]]],
  ['main', [['押上',0],['京成曳舟',1.1],['八広',2.3],['四ツ木',3.1],['京成立石',4.6],['青砥',5.7]]],
  ['main', [['京成高砂',0],['柴又',1.0],['京成金町',2.5]]],
  ['main', [['京成津田沼',0],['京成幕張本郷',2.1],['京成幕張',4.0],['検見川',5.3],['京成稲毛',8.1],
    ['みどり台',9.9],['西登戸',10.9],['新千葉',11.7],['京成千葉',12.3],['千葉中央',12.9]]],
  ['main', [['京成成田',0],['東成田',7.1]]],
  ['chihara', [['千葉中央',0],['千葉寺',2.5],['大森台',4.2],['学園前',7.3],['おゆみ野',8.8],['ちはら台',10.9]]],
  ['matsudo', [['松戸',0],['上本郷',1.7],['松戸新田',2.4],['みのり台',3.0],['八柱',3.8],['常盤平',5.6],
    ['五香',7.4],['元山',8.7],['くぬぎ山',9.6],['北初富',11.4],['新鎌ヶ谷',12.1],['初富',13.3],
    ['鎌ヶ谷大仏',15.4],['二和向台',16.3],['三咲',17.1],['滝不動',18.5],['高根公団',19.5],['高根木戸',20.1],
    ['北習志野',21.0],['習志野',21.7],['薬園台',22.5],['前原',23.9],['新津田沼',25.3],['京成津田沼',26.5]]],
  ['access', [['京成高砂',0],['東松戸',7.5],['新鎌ヶ谷',12.7],['千葉ニュータウン中央',23.8],
    ['印旛日本医大',32.3],['成田湯川',40.7],['空港第２ビル',50.4],['成田空港',51.4]]],
];
const K_EDGE = new Map(); const KEISEI_STATIONS = [];
for (const [sys, sts] of K_LINES) {
  sts.forEach(([s]) => { if (!KEISEI_STATIONS.includes(s)) KEISEI_STATIONS.push(s); });
  for (let i = 1; i < sts.length; i++) {
    const a = norm(sts[i-1][0]), b = norm(sts[i][0]);
    K_EDGE.set([a,b].sort().join('|'), { sys, km: Math.abs(sts[i][1] - sts[i-1][1]) });
  }
}
const kBand = (sys, km) => { const band = K_BANDS[sys].find(([max]) => Math.ceil(km - 1e-9) <= max);
  return band ? { ticket: band[1], ic: band[2] } : null; };
// 京成線内運賃。stations(経路の駅列)があれば経由どおり、無ければ代表経路で計算する。
export function keiseiFare(a, b, stations = null) {
  if (!a || !b || norm(a) === norm(b)) return null;
  const seq = (stations && stations.length >= 2 ? stations : [a, b]).map(norm);
  // 駅列が隣接でない場合(発着のみ)は、制度境界を通る代表経路を組み立てる
  let path = seq;
  if (seq.length === 2) path = keiseiPath(seq[0], seq[1]);
  if (!path) return null;
  // 特定運賃(最終額、バリアフリー込み)
  const ends = [path[0], path.at(-1)].sort().join('|');
  const SPEC = { '京成成田|空港第2ビル':[280,272], '京成成田|成田空港':[280,272],
    '空港第2ビル|成田空港':[160,157], '京成幕張本郷|京成千葉':[250,241], '京成幕張本郷|千葉中央':[250,241] };
  if (SPEC[ends]) return { ticket: SPEC[ends][0], ic: SPEC[ends][1] };
  // 制度ごとの連続区間(run)に分けて併算
  const runs = [];
  for (let i = 1; i < path.length; i++) {
    const e = K_EDGE.get([path[i-1], path[i]].sort().join('|'));
    if (!e) return null; // 駅列が京成の隣接でない(北総駅等が混ざる)場合は引かない
    const last = runs.at(-1);
    if (last && last.sys === e.sys) { last.km += e.km; last.to = path[i]; }
    else runs.push({ sys: e.sys, km: e.km, from: path[i-1], to: path[i] });
  }
  let ticket = 0, ic = 0, barrierRuns = 0;
  for (const r of runs) {
    let sys = r.sys;
    if (sys === 'access') sys = path.some(s => ['成田湯川','空港第2ビル','成田空港'].includes(s)) &&
      (r.from !== '印旛日本医大' || true) && runs.some(x => x.sys === 'access') &&
      (path.includes('成田湯川') || path.at(-1) === '空港第2ビル' || path.at(-1) === '成田空港' ||
       path[0] === '空港第2ビル' || path[0] === '成田空港') ? 'accessA' : 'accessB';
    const v = kBand(sys, r.km); if (!v) return null;
    ticket += v.ticket; ic += v.ic;
    if (sys === 'main' || sys === 'chihara') barrierRuns++;
  }
  if (barrierRuns > 1) { ticket -= 10 * (barrierRuns - 1); ic -= 10 * (barrierRuns - 1); }
  // 乗継割引
  const sysSet = new Set(runs.map(r => r.sys));
  if (sysSet.has('chihara') && sysSet.has('main')) {
    const ch = runs.find(r => r.sys === 'chihara');
    const chEnd = [ch.from, ch.to].find(s => s !== '千葉中央');
    const mainEnd = path[0] === '千葉中央' || runs[0].sys === 'chihara' ? path.at(-1) : path[0];
    let d = 40;
    if (mainEnd === '京成千葉' && ['千葉寺','大森台'].includes(chEnd)) d = 50;
    else if (mainEnd === '京成千葉' && ['学園前','おゆみ野','ちはら台'].includes(chEnd)) d = 70;
    ticket -= d; ic -= d;
  }
  if (sysSet.has('matsudo') && sysSet.has('main')) {
    const mEnd = [path[0], path.at(-1)];
    const zoneA = ['習志野','薬園台','前原','新津田沼'];
    const zoneB = ['船橋競馬場','谷津','京成津田沼','京成大久保','実籾','京成幕張本郷','京成幕張','検見川'];
    if (mEnd.some(s => zoneA.includes(s)) && mEnd.some(s => zoneB.includes(s))) { ticket -= 20; ic -= 20; }
  }
  // 加算運賃
  const airportEnd = ['空港第2ビル','成田空港'].some(s => path[0] === s || path.at(-1) === s);
  const viaAccess = sysSet.has('access');
  if (path.includes('東成田') && (path[0] === '東成田' || path.at(-1) === '東成田')) {
    if (!viaAccess) { ticket += 70; ic += 70; }
  } else if (airportEnd && !viaAccess && sysSet.has('main')) { ticket += 140; ic += 140; }
  return { ticket, ic };
}
// 発着のみから代表経路を組み立てる(制度境界を経由する単純な木構造探索)
function keiseiPath(a, b) {
  const adj = new Map();
  // 発着のみの代表経路では成田空港線を経由しない(空港・アクセス線駅発着を除く)。
  // 京成上野〜松戸は津田沼経由が公式運賃で、高砂・新鎌ヶ谷経由は代表にならない。
  const accessEnds = ['東松戸','新鎌ヶ谷','千葉ニュータウン中央','印旛日本医大','成田湯川','空港第2ビル','成田空港'];
  const useAccess = accessEnds.includes(a) || accessEnds.includes(b);
  for (const [sys, sts] of K_LINES) { if (sys === 'access' && !useAccess) continue;
   for (let i = 1; i < sts.length; i++) {
    const x = norm(sts[i-1][0]), y = norm(sts[i][0]), km = Math.abs(sts[i][1] - sts[i-1][1]);
    (adj.get(x) || adj.set(x, []).get(x)).push([y, km]);
    (adj.get(y) || adj.set(y, []).get(y)).push([x, km]);
   } }
  if (!adj.has(a) || !adj.has(b)) return null;
  // 営業キロ最短の代表経路(ダイクストラ)
  const dist = new Map([[a, 0]]), prev = new Map([[a, null]]), done = new Set();
  while (true) {
    let cur = null, best = Infinity;
    for (const [s, d] of dist) if (!done.has(s) && d < best) { best = d; cur = s; }
    if (cur == null || cur === b) break;
    done.add(cur);
    for (const [nx, km] of adj.get(cur) || []) {
      const nd = best + km;
      if (nd < (dist.get(nx) ?? Infinity)) { dist.set(nx, nd); prev.set(nx, cur); }
    }
  }
  if (!prev.has(b)) return null;
  const path = []; let cur = b;
  while (cur) { path.unshift(cur); cur = prev.get(cur); }
  return path;
}
// 北総駅⇔印旛以東(成田湯川・空港第2ビル・成田空港)の通し運賃。
// 通算キロを成田空港線A表で引く(公式別表と全駅一致を2027-01-02確認)。
export function hokusoAirportFare(hokusoStation, airportStation) {
  const t = SMALL_FARES.hokuso;
  const ka = t.km.find(([s]) => norm(s) === norm(hokusoStation));
  const beyond = { '成田湯川': 8.4, '空港第2ビル': 18.1, '成田空港': 19.1 }[norm(airportStation)];
  if (!ka || beyond == null) return null;
  return kBand('accessA', Math.abs(ka[1] - 32.3) + beyond);
}
