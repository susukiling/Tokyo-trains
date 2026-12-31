// ルート検索: 駅の並び(data/network.json)から、乗換え回数と駅数が少ない経路を探す。時刻表は使わないので所要時間は出さない。
// 同じ駅名の駅は乗換え可能とみなす(会社をまたぐ乗換えもこの近似)。
// ただし同名でも別の駅(小川町=都営新宿線と東武東上線/JR八高線、入谷=日比谷線とJR相模線、
// 霞ケ関=東京メトロと東武東上線、栄町=都電荒川線と千葉モノレール)はグループに分け、
// グループをまたぐ乗換えはしない。座標は同名で1つしか持てず(小川町の座標はどちらでもない場所を指す)、
// 2kmガードだけでは防げないため、実データで確認した同名別駅をここに明示する。
// 浅草はTXだけ約600m東に離れた別駅(銀座線・都営浅草線・東武は接続)。
// 町田はJR横浜線と小田急で駅舎が約490m離れ、改札外を歩く乗換えになる。
// 新しい同名別駅が増えたら、路線IDのグループを1行足す。
export const SAME_NAME_GROUPS = {
  '小川町': [['toei-shinjuku'], ['tobu-tojo', 'jr-hachiko']],
  '入谷': [['tm-hibiya'], ['jr-sagami']],
  '霞ケ関': [['tm-marunouchi', 'tm-chiyoda', 'tm-hibiya'], ['tobu-tojo']],
  '栄町': [['toei-arakawa'], ['chiba-mono-1']],
  '浅草': [['toei-asakusa', 'tm-ginza', 'tobu-isesaki'], ['tx']],
  '町田': [['jr-yokohama'], ['odakyu-odawara']],
};
// 同名別駅同士を結ぶ徒歩連絡(駅名 -> [分, メートル]、いずれも推定)。
// 駅名が同じため WALK_TRANSFERS(駅名ペア)では表せず、グループ間の明示エッジとして持つ。
// ここに無い同名別駅(小川町・入谷・霞ケ関・栄町)は徒歩ではつながない(離れすぎている)。
export const SAME_NAME_WALKS = { '浅草': [8, 600], '町田': [6, 490] };
// 駅の指定は「駅名」か、同名別駅を区別する「駅名@路線ID,路線ID」(候補から選んだとき)。
export const norm = s => String(s || '').normalize('NFKC').split('@')[0].replace(/[〈(（].*?[〉)）]/g, '').replace(/ヶ/g, 'ケ').replace(/駅$/, '').trim();
const parseSpec = s => { const [name, lines] = String(s || '').split('@'); return { name: norm(name), lines: lines ? new Set(lines.split(',').filter(Boolean)) : null }; };
// 時刻表の発時刻 m(0時台の終電は m<180 と符号化)を、base分(今日0:00からの分)から見た発生分に直す。
// dir='fwd': base以降で最初の運行日の列車。深夜0-3時は同じ暦日の始発以降(次の運行日)と、
// その夜の終電(翌0時台)も拾う。dir='back': base以前で最後の列車(到着指定の逆算用)。
// c=その行のダイヤ区分。発生分の運行日の区分と合わない行は null。
// (旧実装は深夜帯で m>=180 の列車しか次の運行日として拾わず、深夜1時検索で
//  翌0:30発の終電を見落としていた。ChatGPTレビューP1-3)
export const trainOcc = (m, base, c, calBase, calOther, dir = 'fwd') => {
  let mm = m;
  if (dir === 'back') { while (mm > base) mm -= 1440; while (mm <= base - 1440) mm += 1440; }
  else { while (mm < base) mm += 1440; while (mm >= base + 1440) mm -= 1440; }
  const op = Math.floor((mm - 180) / 1440), baseOp = Math.floor((base - 180) / 1440);
  if (op === baseOp) return c === calBase ? mm : null;
  if (dir === 'fwd' && op === baseOp + 1 && ((base % 1440) + 1440) % 1440 < 180)
    return c === calOther ? mm : null; // 0-3時: 同じ暦日の始発以降とその夜の終電(次の運行日)
  if (dir === 'back' && op === baseOp - 1) return c === calOther ? mm : null; // 前運行日の終電・深夜
  return null;
};
// 時刻指定(HH:MM)の解釈。日付指定が無いため、現在時刻より大きく前(30分超)の
// 指定は翌日と解釈する(例: 23時に01:00指定→翌01:00)。直前に過ぎた時刻は
// 「今すぐ」の意図とみて当日のままにする。戻り値 {mins, nextDay}、未指定は null。
export const specMin = (v, now) => {
  if (!v) return null;
  const mins = +v.slice(0, 2) * 60 + +v.slice(3, 5);
  return mins < now - 30 ? { mins: mins + 1440, nextDay: true } : { mins, nextDay: false };
};
const TRANSFER = 6;   // 乗換え1回を、駅6つ分の重さとして扱う
// 1駅の重さは路線で違う。地下鉄は駅間が短く1駅約2分、JR快速・中距離は駅間が長く
// 1駅3分以上かかる。一律「1駅=1」だと、駅数の多い地下鉄が不利になり、
// 駅数の少ないJR快速ばかり選ばれて地下鉄経由が候補に入らなくなる。
const RAPID_LINES = new Set(['jr-takasaki', 'jr-utsunomiya', 'jr-tokaido', 'jr-yokosuka',
  'jr-shonan-shinjuku', 'jr-ueno-tokyo', 'jr-saikyo', 'jr-chuo-rapid', 'jr-sobu-rapid', 'jr-joban-rapid']);
export const isMetroLine = id => id.startsWith('tm-') || id.startsWith('yokosub-') || id === 'srr'
  || (id.startsWith('toei-') && id !== 'toei-arakawa');
// 探索コスト(駅数換算)と所要時間の目安(分/駅)
export const stopWeight = id => isMetroLine(id) ? 0.7 : RAPID_LINES.has(id) ? 1.45 : id.startsWith('jr-') ? 1.05 : 0.9;
export const minPerStop = id => isMetroLine(id) ? 1.9 : RAPID_LINES.has(id) ? 3.3 : id.startsWith('jr-') ? 2.5 : 2.2;
// 駅名は違うが同じ乗換駅として扱う徒歩連絡(武蔵野線の北朝霞⇔東上線の朝霞台など)。
// これが無いと武蔵野線から東上線へ乗り換えられず、東京→坂戸で武蔵野線経由が一切出てこない。
// 幕張本郷⇔京成幕張本郷・津田沼⇔新津田沼は座標データが欠けて walking.json のペア選定から
// 漏れ、同じ場所なのに大回り経路(約40分)になっていたため明示する(座標が揃えば実測に置き換わる)。
// 東京⇔有楽町など、同じ路線が通る駅同士はペア選定で除外されていたが、京葉線東京駅は
// 有楽町寄りにあるように、別路線への乗り換えでは徒歩の方が自然な組があるため明示する。
// 3・4番目は walking.json 実測が入るまでの推定(分・メートル)。
export const WALK_TRANSFERS = [['北朝霞', '朝霞台'], ['新秋津', '秋津'], ['南越谷', '新越谷'],
  ['幕張本郷', '京成幕張本郷'], ['津田沼', '新津田沼'],
  ['東京', '有楽町', 10, 750], ['東京', '大手町', 6, 450], ['日比谷', '銀座', 7, 600],
  ['新宿', '新宿三丁目', 8, 650], ['有楽町', '銀座一丁目', 6, 500],
  ['上野', '京成上野', 5, 350], ['船橋', '京成船橋', 5, 350], ['千葉', '京成千葉', 5, 350],
  ['勝田台', '東葉勝田台', 4, 250], ['本八幡', '京成八幡', 6, 450],
  ['川崎', '京急川崎', 6, 450], ['北千住', '京成関屋', 8, 600]];
const WALK = new Map();
for (const [a, b] of WALK_TRANSFERS) { (WALK.get(a) || WALK.set(a, []).get(a)).push(b); (WALK.get(b) || WALK.set(b, []).get(b)).push(a); }
// 直通運転のある路線境界 [路線A, 路線B, 境界駅]。同一駅で路線名が変わっても
// 乗り換えずに通れるため、探索コストでは乗換罰を付けず小さな値だけ数える
// (付けると半蔵門線⇔東武のような直通経路が候補生成で掘れなくなる)。
// 一覧は app.js の THROUGH(表示・待ち時間用、種別による直通可否の deny 付き)と
// 同じ境界にそろえる。種別によって直通しない列車があっても、直通列車自体は
// 存在するので探索では直通として扱う。一覧に無い境界は通常の乗換え扱い。
export const THROUGH_BOUNDARIES = [
  ['tobu-tojo', 'tm-yurakucho', '和光市'], ['tobu-tojo', 'tm-fukutoshin', '和光市'],
  ['seibu-ikebukuro', 'tm-yurakucho', '小竹向原'], ['seibu-ikebukuro', 'tm-fukutoshin', '小竹向原'],
  ['tokyu-toyoko', 'tm-fukutoshin', '渋谷'], ['tokyu-denentoshi', 'tm-hanzomon', '渋谷'],
  ['tokyu-meguro', 'tm-namboku', '目黒'], ['tokyu-meguro', 'toei-mita', '目黒'],
  ['jr-chuo-sobu', 'tm-tozai', '中野'], ['jr-chuo-sobu', 'tm-tozai', '西船橋'],
  ['keio-main', 'toei-shinjuku', '新宿'], ['keio-new', 'toei-shinjuku', '新宿'],
  ['odakyu-odawara', 'tm-chiyoda', '代々木上原'],
  ['keisei-oshiage', 'toei-asakusa', '押上'], ['tobu-isesaki', 'tm-hanzomon', '押上'],
  ['jr-keihin-tohoku', 'jr-negishi', '横浜'], ['jr-chuo-rapid', 'jr-ome', '立川'],
  ['sotetsu-main', 'jr-saikyo', '羽沢横浜国大'], ['sotetsu-shinyokohama', 'tokyu-shinyokohama', '新横浜'],
  ['sotetsu-main', 'sotetsu-shinyokohama', '西谷'], ['sotetsu-shinyokohama', 'jr-saikyo', '羽沢横浜国大'],
  ['jr-takasaki', 'jr-ueno-tokyo', '大宮'], ['jr-utsunomiya', 'jr-ueno-tokyo', '大宮'],
  ['jr-ueno-tokyo', 'jr-tokaido', '横浜'], ['jr-ueno-tokyo', 'jr-tokaido', '大船'],
  ['toei-asakusa', 'keikyu-main', '泉岳寺'], ['keikyu-main', 'keikyu-airport', '京急蒲田'],
  ['jr-yokosuka', 'jr-sobu-rapid', '東京'], ['jr-joban-rapid', 'jr-ueno-tokyo', '上野'],
  ['jr-sobu-rapid', 'jr-sobu-main', '千葉'], ['jr-sobu-rapid', 'jr-narita', '佐倉'],
  ['jr-keiyo', 'jr-uchibo', '蘇我'], ['jr-keiyo', 'jr-sotobo', '蘇我'],
  ['jr-sobu-main', 'jr-narita', '佐倉'], ['jr-narita', 'jr-narita-abiko', '成田'],
  ['jr-narita', 'jr-narita-airport', '成田'], ['jr-narita', 'jr-kashima', '香取'],
  ['jr-sotobo', 'jr-togane', '大網'], ['jr-sobu-main', 'jr-togane', '成東'],
  ['tm-marunouchi', 'tm-marunouchi-branch', '中野坂上'],
  ['tm-hanzomon', 'tobu-isesaki-oshiage', '押上'], ['tobu-isesaki-oshiage', 'tobu-isesaki', '曳舟'],
  ['toei-oedo', 'toei-oedo-branch', '新宿'],
];
const throughSetOf = list => new Set(list.flatMap(([a, b, st]) =>
  [`${norm(st)}|${a}|${b}`, `${norm(st)}|${b}|${a}`]));
const THROUGH_SET = throughSetOf(THROUGH_BOUNDARIES);
const distKm = (a, b) => { const R = 6371, p = Math.PI / 180, h = Math.sin((b[0]-a[0])*p/2)**2 + Math.cos(a[0]*p)*Math.cos(b[0]*p)*Math.sin((b[1]-a[1])*p/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };

// ODPTの京葉線 stationOrder は支線の西船橋を本線(市川塩浜〜二俣新町〜南船橋)に挟み込んだ
// 一本の並びで来るため、そのままだと「二俣新町→西船橋」という存在しない区間が生まれる。
// 実際は 本線: 市川塩浜-二俣新町-南船橋 / 支線: 市川塩浜-西船橋 / 武蔵野線直通: 西船橋-南船橋-(二俣新町は通過)-海浜幕張止まり(蘇我方面は京葉線)。
// 線形の駅順で表すため、本線から西船橋を外し、支線を別路線として足し、武蔵野線を直通区間まで延ばす。
// データ生成(scripts/build-network.mjs)でも同じ補正をし、古いデータでも表示側で直るよう両方で適用する(冪等)。
export function fixBranchLines(linesIn) {
  const lines = { ...linesIn };
  // 総武本線の stationOrder が東京〜銚子で来ると総武快速(東京〜千葉)と区間が重複し、
  // 経路検索で同じ列車が「総武本線」として二重に出る。千葉以東だけに切り取る
  // (東京〜千葉は総武快速・中央総武各停が担う。直通は千葉境界で扱う)。
  const sobu = lines['jr-sobu-main'];
  if (Array.isArray(sobu) && sobu.includes('東京') && sobu.includes('千葉'))
    lines['jr-sobu-main'] = sobu.slice(sobu.indexOf('千葉'));
  // 鹿島線は香取〜鹿島サッカースタジアム。佐原始まりで来たら成田線との重複を切る
  const kashima = lines['jr-kashima'];
  if (Array.isArray(kashima) && kashima.includes('佐原') && kashima.includes('香取'))
    lines['jr-kashima'] = kashima.slice(kashima.indexOf('香取'));
  const keiyo = lines['jr-keiyo'];
  if (Array.isArray(keiyo) && keiyo.includes('市川塩浜') && keiyo.includes('二俣新町')) {
    const main = keiyo.filter(s => s !== '西船橋');
    lines['jr-keiyo'] = main;
    if (!lines['jr-keiyo-nishifuna']) lines['jr-keiyo-nishifuna'] = [...main.slice(0, main.indexOf('市川塩浜') + 1), '西船橋'];
    const musa = lines['jr-musashino'], j = main.indexOf('南船橋'), k = main.indexOf('海浜幕張');
    if (Array.isArray(musa) && j > 0 && k > j) {
      if (musa.at(-1) === '西船橋') lines['jr-musashino'] = [...musa, ...main.slice(j, k + 1)];
      else if (musa.includes('海浜幕張')) lines['jr-musashino'] = musa.slice(0, musa.indexOf('海浜幕張') + 1);
    }
  }
  // 丸ノ内線の方南町支線: stationOrder は本線(荻窪〜池袋)だけが来て支線が捨てられる。
  // 中野坂上から分岐する支線を別路線として足す(直通列車もあるが境界は中野坂上)。
  const maru = lines['tm-marunouchi'];
  if (Array.isArray(maru) && maru.includes('中野坂上') && !lines['tm-marunouchi-branch'])
    lines['tm-marunouchi-branch'] = ['中野坂上', '中野新橋', '中野富士見町', '方南町'];
  // 半蔵門線⇔東武の直通境界 押上–曳舟: 東武伊勢崎線の並びに押上が無く直通が作れない。
  // 押上–曳舟を支線として足す(浅草方面とは曳舟で接続、直通は半蔵門線⇔東武)。
  const isesaki = lines['tobu-isesaki'];
  if (Array.isArray(isesaki) && isesaki.includes('曳舟') && !isesaki.includes('押上') && !lines['tobu-isesaki-oshiage'])
    lines['tobu-isesaki-oshiage'] = ['押上', '曳舟'];
  // 大江戸線は6の字型で都庁前が2回現れる線形配列で来る。そのままだと都庁前の
  // 隣接が片側(新宿西口側)しか見えず、都庁前→六本木が逆回り23駅になる。
  // 環状部(都庁前→新宿西口→…→六本木→…→新宿)と、放射部側の短い並び
  // (新宿→都庁前→西新宿五丁目→…→光が丘)に分け、境界は新宿(直通)と都庁前(乗換)。
  const oedo = lines['toei-oedo'];
  if (Array.isArray(oedo) && oedo.filter(x => x === '都庁前').length === 2 && oedo.includes('新宿') && oedo.includes('光が丘')) {
    const i1 = oedo.indexOf('都庁前'), i2 = oedo.indexOf('都庁前', i1 + 1);
    const loop = oedo.slice(i1, i2);            // 都庁前…新宿
    const radial = oedo.slice(i2);              // 都庁前…光が丘
    if (loop.at(-1) === '新宿' && radial.at(-1) === '光が丘') {
      lines['toei-oedo'] = loop;
      lines['toei-oedo-branch'] = ['新宿', ...radial];
    }
  }
  // 東京モノレール羽田空港線: ODPTの取得対象に入っておらず路線自体が無いため静的に足す。
  // 駅順は公式の駅一覧どおり。第1・第2ターミナルは京急側の駅名に合わせて
  // 「羽田空港第１・第２ターミナル」1駅にまとめる(このアプリの駅名体系)。
  // 時刻表・運賃データは無いので、発時刻は出さず所要時間は目安になる。
  if (!lines['tokyo-mono'])
    lines['tokyo-mono'] = ['浜松町', '天王洲アイル', '大井競馬場前', '流通センター', '昭和島',
      '整備場', '天空橋', '羽田空港第３ターミナル', '新整備場', '羽田空港第１・第２ターミナル'];
  // 上野東京ライン: 宇都宮線・高崎線⇔東海道線の直通系統。路線データには
  // 上野–東京の区間しか無く(または路線自体が無く)、直通が東京での乗換え扱いになる。
  // 普通列車の停車駅(大宮〜大船)を系統として足す。常磐線直通は品川までで、
  // jr-joban-rapid が既に品川まで持っているため境界は上野で扱う。
  const uenoTokyo = lines['jr-ueno-tokyo'];
  if (!Array.isArray(uenoTokyo) || uenoTokyo.length < 3)
    lines['jr-ueno-tokyo'] = ['大宮', 'さいたま新都心', '浦和', '赤羽', '尾久', '上野', '東京',
      '新橋', '品川', '川崎', '横浜', '戸塚', '大船'];
  // 相鉄・JR直通: 埼京線の並びが大崎始まりで、羽沢横浜国大が相鉄側にしか無いため
  // 二俣川→新宿が横浜経由になる。直通区間(羽沢横浜国大–武蔵小杉–西大井)を
  // 埼京線の南側に延ばす(新川崎・鶴見はホームが無く通過)。
  const saikyo = lines['jr-saikyo'];
  if (Array.isArray(saikyo) && saikyo[0] === '大崎' && !saikyo.includes('羽沢横浜国大'))
    lines['jr-saikyo'] = ['羽沢横浜国大', '武蔵小杉', '西大井', ...saikyo];
  return lines;
}

// walking: data/walking.json(Valhalla/OSMで事前計算した徒歩連絡)。無ければ既存3組のみ推定で使う。
export function indexNet(net, walking = null) {
  const st = new Map(), names = new Map(), lines = {};
  for (const [line, l0] of Object.entries(fixBranchLines(net.lines))) {
    const list = (net.loops || []).includes(line) && l0.length > 1 && l0[0] === l0.at(-1) ? l0.slice(0, -1) : l0; lines[line] = list;
    list.forEach((raw, i) => { const k = norm(raw); if (!k) return;
      // 同名別駅はグループ番号 g で区別する(通常の駅は全路線 g=0)。
      // 表に無い路線が同名駅に現れたら、既存グループと混ざらないよう路線ごとの別グループにする。
      const groups = SAME_NAME_GROUPS[k];
      const g = groups ? groups.findIndex(gr => gr.includes(line)) : 0;
      (st.get(k) || st.set(k, []).get(k)).push({ line, i, raw, g: g < 0 ? `x:${line}` : g });
      if (!names.has(k)) names.set(k, k); });
  }
  const coords = new Map(Object.entries(net.coords || {}).map(([k, v]) => [norm(k), v]));
  const rawCoords = new Map(Object.entries(net.coords || {}));
  // 同名別駅の一覧(候補表示で区別するために使う): 駅名 -> [{lines:[路線ID...]}]
  const sameName = new Map();
  for (const [k, occ] of st) {
    const byG = new Map();
    for (const o of occ) { if (!byG.has(o.g)) byG.set(o.g, []); if (!byG.get(o.g).includes(o.line)) byG.get(o.g).push(o.line); }
    if (byG.size > 1) sameName.set(k, [...byG.values()].map(ls => ({ lines: ls })));
  }
  // 徒歩連絡の隣接表: 駅名 -> [{to, mins, meters, wcMins}](mins等は未計算なら null)
  const walk = new Map();
  const addWalk = (a, b, v) => { (walk.get(a) || walk.set(a, []).get(a)).push({ to: b, mins: v?.[0] ?? null, meters: v?.[1] ?? null, wcMins: v?.[2] ?? null }); };
  for (const [k, v] of Object.entries(walking?.pairs || {})) {
    const [a, b] = k.split('|'); if (!a || !b || !st.has(a) || !st.has(b)) continue;
    addWalk(a, b, v); addWalk(b, a, v);
  }
  for (const [a, b, mins, meters] of WALK_TRANSFERS) {
    if (!(walk.get(a) || []).some(x => x.to === b)) {
      const v = mins ? [mins, meters, Math.max(mins, Math.round((meters || 300) / 48))] : null;
      addWalk(a, b, v); addWalk(b, a, v);
    }
  }
  // 探索用の隣接表を事前計算する(search のたびに駅名正規化・座標距離・
  // 直通判定を繰り返さないため)。エッジの並び順は従来の探索順
  // (隣駅→同一駅乗換え→徒歩連絡)と一致させ、結果が変わらないようにする。
  const loops = new Set(net.loops || []);
  const occs = [];
  for (const [k, occ] of st) for (const o of occ) { o.k = k; o.id = occs.length; occs.push(o); }
  for (const o of occs) {
    const list = lines[o.line], w = stopWeight(o.line);
    o.neighbors = [];
    for (const dir of [-1, 1]) {
      let j = o.i + dir;
      if (loops.has(o.line)) j = (j + list.length) % list.length;
      else if (j < 0 || j >= list.length) continue;
      const nk = norm(list[j]); if (!nk) continue;
      const t = st.get(nk)?.find(x => x.line === o.line);
      if (t && t !== o) o.neighbors.push([t, w]);
    }
    // 同一駅での路線変更: [相手occ, 種別, 上乗せ] 種別 0=乗換え 1=直通境界
    // 2=同名別駅間の徒歩(上乗せ=徒歩分/2.2)。座標ガードで弾く組は入れない。
    o.transfers = [];
    for (const x of st.get(o.k)) {
      if (x.line === o.line) continue;
      if (x.g !== o.g) {
        const sw = SAME_NAME_WALKS[o.k];
        if (sw) o.transfers.push([x, 2, sw[0] / 2.2]);
        continue;
      }
      const ca = rawCoords.get(o.raw), cb = rawCoords.get(x.raw);
      if (ca && cb && distKm(ca, cb) > 2) continue;
      // 京葉線本線⇔支線の乗換え(市川塩浜等)は候補として出すが、武蔵野線直通や
      // 南船橋での武蔵野線乗換えより優先しないよう、探索コストに上乗せする。
      const keiyo = (o.line === 'jr-keiyo' && x.line === 'jr-keiyo-nishifuna')
        || (o.line === 'jr-keiyo-nishifuna' && x.line === 'jr-keiyo') ? 4 : 0;
      o.transfers.push([x, THROUGH_SET.has(`${o.k}|${o.line}|${x.line}`) ? 1 : 0, keiyo]);
    }
    // 徒歩連絡: [相手occ, 徒歩分/2.2]。同名別駅(霞ヶ関=東武と霞ケ関=メトロ等)は
    // 徒歩連絡ペアの駅名が正規化で衝突し、遠く離れた同名駅へワープしてしまうため、
    // 両端の実座標が離れていれば使わない。
    o.walks = [];
    for (const wlk of walk.get(o.k) || [])
      for (const x of st.get(wlk.to) || []) {
        const wa = rawCoords.get(o.raw), wb = rawCoords.get(x.raw);
        if (wa && wb && distKm(wa, wb) > 2.5) continue;
        o.walks.push([x, (wlk.mins ?? 4) / 2.2]);
      }
  }
  // 路線ごとの駅位置(正規化名 -> 位置の配列)。区間内部の隣接検証に使う。
  const linePos = {};
  for (const [line, list] of Object.entries(lines)) {
    const m = new Map();
    list.forEach((raw, i) => { const k = norm(raw); if (!m.has(k)) m.set(k, []); m.get(k).push(i); });
    linePos[line] = m;
  }
  return { net, lines, st, coords, rawCoords, sameName, walk, occs, linePos, loops,
    names: [...names.keys()].sort((a, b) => a.localeCompare(b, 'ja')) };
}

// through: 直通境界リスト(省略時は THROUGH_BOUNDARIES。app.js の THROUGH を
// そのまま渡してもよい。4要素目の deny 正規表現は探索では使わない)。
// throughCost: 直通境界1回の探索コスト(乗換罰 transfer の代わり)。
export function search(ix, fromRaw, toRaw, { avoid = new Set(), penalty = {}, transfer = TRANSFER,
  through = null, throughCost = 0.5 } = {}) {
  const F = parseSpec(fromRaw), T = parseSpec(toRaw), from = F.name, to = T.name;
  if (!ix.st.has(from) || !ix.st.has(to)) return null;
  // 同じ駅名でも同名別駅同士(小川町(都営)->小川町(東武))は経路検索できる。同一駅なら null。
  if (from === to && (!F.lines || !T.lines || [...F.lines].some(l => T.lines.has(l)))) return null;
  // 直通境界リストを差し替えた場合だけ、その場で判定し直す(通常は隣接表の種別を使う)
  const throughSet = through ? throughSetOf(through) : null;
  const n = ix.occs.length;
  const dist = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const seen = new Uint8Array(n);
  // 二分ヒープ(jrfare.js shortestFrom と同方式)。同コストでは挿入順(seq)を
  // タイブレークにして、従来の線形走査(先頭の最小値を取る)と取り出し順を
  // 完全に一致させる(高速化で結果が変わらないことの担保)。
  let cap = 4096, hlen = 0, seq = 0;
  let hd = new Float64Array(cap), hseq = new Int32Array(cap), hocc = new Int32Array(cap);
  const heapPush = (d, id) => {
    if (hlen === cap) { cap *= 2;
      const nd = new Float64Array(cap); nd.set(hd); hd = nd;
      const ns = new Int32Array(cap); ns.set(hseq); hseq = ns;
      const no = new Int32Array(cap); no.set(hocc); hocc = no; }
    let i = hlen++; hd[i] = d; hseq[i] = seq++; hocc[i] = id;
    while (i > 0) { const par = (i - 1) >> 1;
      if (hd[i] > hd[par] || (hd[i] === hd[par] && hseq[i] > hseq[par])) break;
      let t = hd[i]; hd[i] = hd[par]; hd[par] = t;
      t = hseq[i]; hseq[i] = hseq[par]; hseq[par] = t;
      t = hocc[i]; hocc[i] = hocc[par]; hocc[par] = t;
      i = par; }
  };
  const push = (o, d, p) => { if (d < dist[o.id]) { dist[o.id] = d; prev[o.id] = p; heapPush(d, o.id); } };
  for (const o of ix.st.get(from))
    if (!avoid.has(o.line) && (!F.lines || F.lines.has(o.line))) push(o, penalty[o.line] || 0, -1);
  while (hlen) {
    // heapPop: 先頭を取り出し、末尾を先頭へ移して沈める
    const d = hd[0], id = hocc[0];
    hlen--;
    if (hlen) { hd[0] = hd[hlen]; hseq[0] = hseq[hlen]; hocc[0] = hocc[hlen];
      let i = 0;
      for (;;) { let m = i;
        const l = 2 * i + 1, r = l + 1;
        if (l < hlen && (hd[l] < hd[m] || (hd[l] === hd[m] && hseq[l] < hseq[m]))) m = l;
        if (r < hlen && (hd[r] < hd[m] || (hd[r] === hd[m] && hseq[r] < hseq[m]))) m = r;
        if (m === i) break;
        let t = hd[i]; hd[i] = hd[m]; hd[m] = t;
        t = hseq[i]; hseq[i] = hseq[m]; hseq[m] = t;
        t = hocc[i]; hocc[i] = hocc[m]; hocc[m] = t;
        i = m; } }
    if (seen[id]) continue; seen[id] = 1;
    const here = ix.occs[id];
    if (here.k === to && (!T.lines || T.lines.has(here.line))
      && !(from === to && prev[id] < 0)) return build(ix, prev, id);
    for (const [t, w] of here.neighbors) push(t, d + w, id);
    for (const [x, kind, extra] of here.transfers) {
      if (avoid.has(x.line)) continue;
      // 直通境界(半蔵門線⇔東武の押上・曳舟など)は乗り換えではないので
      // 乗換罰を付けず throughCost だけ数える。同名別駅間の徒歩(kind=2)は
      // 乗換罰+徒歩分の重さ。
      const isThrough = throughSet ? throughSet.has(`${here.k}|${here.line}|${x.line}`) : kind === 1;
      const base = kind === 2 ? transfer + extra : isThrough ? throughCost : transfer;
      push(x, d + base + (kind === 2 ? 0 : extra) + (penalty[x.line] || 0), id);
    }
    // 徒歩連絡(北朝霞⇔朝霞台や近接駅): 駅名が違う乗換駅へ、乗換え+徒歩分の重さで移る。
    // 徒歩時間は Valhalla 事前計算(walking.json)があれば実測、無ければ約4分と推定する。
    for (const [x, w] of here.walks) {
      if (avoid.has(x.line)) continue;
      push(x, d + transfer + w + (penalty[x.line] || 0), id);
    }
  }
  return null;
}
function build(ix, prev, end) {
  const path = []; for (let id = end; id >= 0; id = prev[id]) path.push(ix.occs[id]); path.reverse();
  const segs = [];
  for (const o of path) {
    const last = segs.at(-1);
    if (last && last.line === o.line) { if (last.stations.at(-1) !== o.raw) last.stations.push(o.raw); }
    else segs.push({ line: o.line, stations: [o.raw] });
  }
  const out = segs.map(s => ({ line: s.line, from: s.stations[0], to: s.stations.at(-1), stops: s.stations.length - 1, stations: s.stations })).filter(s => s.stops > 0);
  // 徒歩連絡を区間に紐付ける: 各区間の walkBefore(乗る前の徒歩)と、最後の walkAfter。
  // 経路の節目(駅名が変わる遷移)が徒歩。時間・距離は walking.json の実測、無ければ null(推定扱い)。
  const walkInfo = (a, b) => {
    // 同名別駅間の徒歩(浅草TX⇔浅草・町田)は駅名が同じため SAME_NAME_WALKS から引く
    if (norm(a) === norm(b) && SAME_NAME_WALKS[norm(a)]) {
      const [mins, meters] = SAME_NAME_WALKS[norm(a)];
      return { from: a, to: b, mins, meters, wcMins: Math.max(mins, Math.round(meters / 48)) };
    }
    const w = (ix.walk?.get(norm(a)) || []).find(x => x.to === norm(b));
    return { from: a, to: b, mins: w?.mins ?? null, meters: w?.meters ?? null, wcMins: w?.wcMins ?? null };
  };
  // 区間の節目が徒歩かどうか: 駅名が変わる場合と、同名別駅のグループを
  // またぐ場合(浅草TX→浅草など。駅名だけでは判別できないので路線のグループで見る)
  const groupOf = (k, line) => ix.st.get(norm(k))?.find(x => x.line === line)?.g;
  const isWalkBoundary = (prevSeg, seg) => {
    const a = prevSeg.stations.at(-1), b = seg.stations[0];
    if (norm(a) !== norm(b)) return true;
    return !!SAME_NAME_WALKS[norm(a)] && groupOf(a, prevSeg.line) !== groupOf(b, seg.line);
  };
  let segIdx = -1;
  for (let i = 0; i < segs.length; i++) {
    const isRide = segs[i].stations.length > 1;
    if (i && isWalkBoundary(segs[i - 1], segs[i])) {
      const w = walkInfo(segs[i - 1].stations.at(-1), segs[i].stations[0]);
      if (isRide) out[segIdx + 1].walkBefore = w;
    }
    if (isRide) segIdx++;
  }
  const lastSeg = segs.at(-1);
  // 徒歩だけの経路(幕張本郷->京成幕張本郷、浅草TX->浅草など)は乗車区間が
  // 無いので、徒歩区間そのものを返す
  const walkOnly = !out.length && segs.length > 1 && isWalkBoundary(segs[0], lastSeg)
    ? walkInfo(segs[0].stations[0], lastSeg.stations[0]) : null;
  const walkAfter = walkOnly || (lastSeg && lastSeg.stations.length === 1 && out.length
    && isWalkBoundary({ line: out.at(-1).line, stations: [out.at(-1).to] }, lastSeg)
    ? walkInfo(out.at(-1).to, lastSeg.stations[0]) : null);
  const walks = [...out.map(x => x.walkBefore).filter(Boolean), ...(walkAfter ? [walkAfter] : [])];
  return { segs: out, stops: out.reduce((a, s) => a + s.stops, 0), transfers: Math.max(0, out.length - 1),
    walks, walkAfter,
    walkMins: walks.reduce((a, w) => a + (w.mins ?? 4), 0),
    walkMeters: walks.reduce((a, w) => a + (w.meters ?? 300), 0) };
}

// 候補経路の連続性検査: 始点・終点が合っているか、区間と区間の間が
// 同じ駅か徒歩連絡(walkBefore)でつながっているかを見る。
// 変種生成で徒歩連絡が落ちると「京王八王子→八王子」のように徒歩なしで
// 駅間を飛ぶ候補が生まれるため、候補に入れる前にこれで弾く。
// ix(indexNetの結果)を渡すと区間内部の隣接も検証する: stations[i]と[i+1]が
// 同じ路線の駅順で隣り合うか(環状線は末尾→先頭も隣接)。支線分割・直通境界は
// 区間が分かれるため、区間内部だけ見れば正常な直通を誤除外しない。
export function routeContinuity(r, fromRaw, toRaw, ix = null) {
  const problems = [];
  if (!r || (!r.segs?.length && !r.walkAfter)) return { ok: false, problems: ['区間が無い'] };
  const from = norm(fromRaw), to = norm(toRaw);
  const start = r.segs[0]?.walkBefore?.from || r.segs[0]?.from || r.walkAfter?.from;
  const end = r.walkAfter?.to || r.segs.at(-1)?.to;
  if (norm(start) !== from) problems.push(`始点が ${start} で ${from} と違う`);
  if (norm(end) !== to) problems.push(`終点が ${end} で ${to} と違う`);
  r.segs.forEach((sg, i) => {
    if (!sg.stations?.length || norm(sg.stations[0]) !== norm(sg.from) || norm(sg.stations.at(-1)) !== norm(sg.to))
      problems.push(`区間${i + 1}(${sg.line})の駅並びと発着が食い違う`);
    if (!(sg.stops > 0)) problems.push(`区間${i + 1}(${sg.line})の停車駅数が0`);
    if (ix?.linePos?.[sg.line] && sg.stations?.length > 1) {
      const pos = ix.linePos[sg.line], len = ix.lines[sg.line].length, loop = ix.loops?.has(sg.line);
      for (let k = 0; k + 1 < sg.stations.length; k++) {
        const pa = pos.get(norm(sg.stations[k])), pb = pos.get(norm(sg.stations[k + 1]));
        if (!pa || !pb) { problems.push(`区間${i + 1}(${sg.line})の駅 ${!pa ? sg.stations[k] : sg.stations[k + 1]} が駅順に無い`); break; }
        const adj = pa.some(a => pb.some(b => Math.abs(a - b) === 1
          || (loop && ((a === 0 && b === len - 1) || (b === 0 && a === len - 1)))));
        if (!adj) { problems.push(`区間${i + 1}(${sg.line})の ${sg.stations[k]}→${sg.stations[k + 1]} が隣接していない`); break; }
      }
    }
    const wb = sg.walkBefore;
    if (wb && norm(wb.to) !== norm(sg.from)) problems.push(`区間${i + 1}の徒歩連絡の到着 ${wb.to} が乗車駅 ${sg.from} と違う`);
    if (i) {
      const prev = r.segs[i - 1];
      if (norm(prev.to) !== norm(sg.from)) {
        if (!wb) problems.push(`${prev.to}→${sg.from} が徒歩連絡なしで飛んでいる`);
        else if (norm(wb.from) !== norm(prev.to)) problems.push(`徒歩連絡の出発 ${wb.from} が前区間の到着 ${prev.to} と違う`);
      }
    }
  });
  if (r.walkAfter && r.segs.length && norm(r.walkAfter.from) !== norm(r.segs.at(-1).to))
    problems.push(`最後の徒歩連絡の出発 ${r.walkAfter.from} が最終区間の到着 ${r.segs.at(-1).to} と違う`);
  return { ok: problems.length === 0, problems };
}
