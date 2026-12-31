// ルート検索: 駅の並び(data/network.json)から、乗換え回数と駅数が少ない経路を探す。時刻表は使わないので所要時間は出さない。
// 同じ駅名の駅は乗換え可能とみなす(会社をまたぐ乗換えもこの近似)。
// ただし同名でも別の駅(小川町=都営新宿線と東武東上線/JR八高線、入谷=日比谷線とJR相模線、
// 霞ケ関=東京メトロと東武東上線、栄町=都電荒川線と千葉モノレール)はグループに分け、
// グループをまたぐ乗換えはしない。座標は同名で1つしか持てず(小川町の座標はどちらでもない場所を指す)、
// 2kmガードだけでは防げないため、実データで確認した同名別駅をここに明示する。
// 新しい同名別駅が増えたら、路線IDのグループを1行足す。
export const SAME_NAME_GROUPS = {
  '小川町': [['toei-shinjuku'], ['tobu-tojo', 'jr-hachiko']],
  '入谷': [['tm-hibiya'], ['jr-sagami']],
  '霞ケ関': [['tm-marunouchi', 'tm-chiyoda', 'tm-hibiya'], ['tobu-tojo']],
  '栄町': [['toei-arakawa'], ['chiba-mono-1']],
};
// 駅の指定は「駅名」か、同名別駅を区別する「駅名@路線ID,路線ID」(候補から選んだとき)。
export const norm = s => String(s || '').normalize('NFKC').split('@')[0].replace(/[〈(（].*?[〉)）]/g, '').replace(/ヶ/g, 'ケ').replace(/駅$/, '').trim();
const parseSpec = s => { const [name, lines] = String(s || '').split('@'); return { name: norm(name), lines: lines ? new Set(lines.split(',').filter(Boolean)) : null }; };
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
  return { net, lines, st, coords, rawCoords, sameName, walk, names: [...names.keys()].sort((a, b) => a.localeCompare(b, 'ja')) };
}

export function search(ix, fromRaw, toRaw, { avoid = new Set(), penalty = {}, transfer = TRANSFER } = {}) {
  const F = parseSpec(fromRaw), T = parseSpec(toRaw), from = F.name, to = T.name;
  if (!ix.st.has(from) || !ix.st.has(to)) return null;
  // 同じ駅名でも同名別駅同士(小川町(都営)->小川町(東武))は経路検索できる。同一駅なら null。
  if (from === to && (!F.lines || !T.lines || [...F.lines].some(l => T.lines.has(l)))) return null;
  const loops = new Set(ix.net.loops || []);
  const key = (k, line) => `${k}|${line}`;
  const dist = new Map(), prev = new Map(), open = [];
  const push = (k, line, d, p) => { const id = key(k, line); if (d < (dist.get(id) ?? Infinity)) { dist.set(id, d); prev.set(id, p); open.push([d, k, line]); } };
  for (const { line } of ix.st.get(from)) if (!avoid.has(line) && (!F.lines || F.lines.has(line))) push(from, line, penalty[line] || 0, null);
  const seen = new Set();
  while (open.length) {
    let mi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[mi][0]) mi = i;
    const [d, k, line] = open.splice(mi, 1)[0], id = key(k, line);
    if (seen.has(id)) continue; seen.add(id);
    if (k === to && (!T.lines || T.lines.has(line)) && !(from === to && prev.get(id) == null)) return build(ix, prev, id);
    const list = ix.lines[line], here = ix.st.get(k).find(x => x.line === line); if (!here) continue;
    for (const dir of [-1, 1]) {
      let j = here.i + dir; if (loops.has(line)) j = (j + list.length) % list.length; else if (j < 0 || j >= list.length) continue;
      const nk = norm(list[j]); if (nk) push(nk, line, d + stopWeight(line), id);
    }
    for (const o of ix.st.get(k)) { if (o.line === line || avoid.has(o.line)) continue;
      if (o.g !== here.g) continue;   // 同名別駅(小川町など)では乗り換えられない
      // 京葉線本線⇔支線の乗換え(市川塩浜等)は候補として出すが、武蔵野線直通や
      // 南船橋での武蔵野線乗換えより優先しないよう、探索コストに上乗せする。
      const keiyoBranch = (line === 'jr-keiyo' && o.line === 'jr-keiyo-nishifuna') || (line === 'jr-keiyo-nishifuna' && o.line === 'jr-keiyo') ? 4 : 0;
      const ca = ix.rawCoords?.get(here.raw), cb = ix.rawCoords?.get(o.raw); if (ca && cb && distKm(ca, cb) > 2) continue; push(k, o.line, d + transfer + keiyoBranch + (penalty[o.line] || 0), id); }
    // 徒歩連絡(北朝霞⇔朝霞台や近接駅): 駅名が違う乗換駅へ、乗換え+徒歩分の重さで移る。
    // 徒歩時間は Valhalla 事前計算(walking.json)があれば実測、無ければ約4分と推定する。
    for (const w of ix.walk?.get(k) || [])
      for (const o of ix.st.get(w.to) || []) { if (avoid.has(o.line)) continue;
        // 同名別駅(霞ヶ関=東武と霞ケ関=メトロ等)は徒歩連絡ペアの駅名が正規化で
        // 衝突し、遠く離れた同名駅へワープしてしまう。両端の実座標が離れていれば使わない。
        const wa = ix.rawCoords?.get(here.raw), wb = ix.rawCoords?.get(o.raw);
        if (wa && wb && distKm(wa, wb) > 2.5) continue;
        push(w.to, o.line, d + transfer + (w.mins ?? 4) / 2.2 + (penalty[o.line] || 0), id); }
  }
  return null;
}
function build(ix, prev, end) {
  const path = []; for (let id = end; id; id = prev.get(id)) path.push(id); path.reverse();
  const segs = [];
  const rawOf = (k, line) => ix.st.get(k)?.find(x => x.line === line)?.raw || k;
  for (const id of path) {
    const [k, line] = id.split('|'), last = segs.at(-1), raw = rawOf(k, line);
    if (last && last.line === line) { if (last.stations.at(-1) !== raw) last.stations.push(raw); }
    else segs.push({ line, stations: [raw] });
  }
  const out = segs.map(s => ({ line: s.line, from: s.stations[0], to: s.stations.at(-1), stops: s.stations.length - 1, stations: s.stations })).filter(s => s.stops > 0);
  // 徒歩連絡を区間に紐付ける: 各区間の walkBefore(乗る前の徒歩)と、最後の walkAfter。
  // 経路の節目(駅名が変わる遷移)が徒歩。時間・距離は walking.json の実測、無ければ null(推定扱い)。
  const walkInfo = (a, b) => {
    const w = (ix.walk?.get(norm(a)) || []).find(x => x.to === norm(b));
    return { from: a, to: b, mins: w?.mins ?? null, meters: w?.meters ?? null, wcMins: w?.wcMins ?? null };
  };
  let segIdx = -1;
  for (let i = 0; i < segs.length; i++) {
    const isRide = segs[i].stations.length > 1;
    if (i && norm(segs[i - 1].stations.at(-1)) !== norm(segs[i].stations[0])) {
      const w = walkInfo(segs[i - 1].stations.at(-1), segs[i].stations[0]);
      if (isRide) out[segIdx + 1].walkBefore = w;
    }
    if (isRide) segIdx++;
  }
  const lastSeg = segs.at(-1);
  // 徒歩だけの経路(幕張本郷->京成幕張本郷など)は乗車区間が無いので、徒歩区間そのものを返す
  const walkOnly = !out.length && segs.length > 1
    && norm(segs[0].stations[0]) !== norm(lastSeg.stations[0])
    ? walkInfo(segs[0].stations[0], lastSeg.stations[0]) : null;
  const walkAfter = walkOnly || (lastSeg && lastSeg.stations.length === 1 && out.length
    && norm(out.at(-1).to) !== norm(lastSeg.stations[0])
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
export function routeContinuity(r, fromRaw, toRaw) {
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
