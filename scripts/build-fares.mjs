// ODPTの運賃(odpt:RailwayFare)・駅時刻表(odpt:StationTimetable)・列車時刻表(odpt:TrainTimetable)を
// fares.json / timetable.json / segment-times.json にまとめる。
// 運賃APIは1回1000件で打ち切られるため、駅(fromStation)ごとに取得する。
// segment-times.json は列車時刻表の停車駅ペア(急行が飛ばす駅を含む)の実測所要分(中央値)で、
// 経路検索の所要時間を駅数推定ではなく時刻表ベースにするために使う。
// 取得対象事業者はODPTデータカタログで駅時刻表/列車時刻表が確認できた範囲。
// カタログに無い事業者(埼玉高速・北総・東葉高速・みなとみらい・江ノ電等)は時刻表データ自体が
// 公開されていないため対象外(アプリ側は駅間距離推定に落ちる)。
import { writeFile } from 'node:fs/promises';
import { LINES, COMPANIES } from '../js/lines.js';
import { JR_MAP, INFO_MAP } from './maps.mjs';
const T = process.env.ODPT_TOKEN, C = process.env.ODPT_CHALLENGE_TOKEN;
const STD = 'https://api.odpt.org/api/v4/', CH = 'https://api-challenge.odpt.org/api/v4/';
// [会社key, ODPT operator, base, key, 運賃を取るか]
// 会社跨ぎ運賃は各社運賃の合算で出すため、ODPTに運賃データがある会社は取る
// (相鉄・横浜市営・TX・りんかい・ゆりかもめ・多摩モノを含む。駅数が少ない会社ばかりで
// 取得時間・サイズ増は小さい)。京成・小田急はODPTに運賃データ自体が無いため取らない。
const OPS = [
  ['tm', 'TokyoMetro', STD, T, true], ['toei', 'Toei', STD, T, true],
  ['jre', 'JR-East', CH, C, false], ['tokyu', 'Tokyu', CH, C, true], ['keio', 'Keio', CH, C, true],
  ['tobu', 'Tobu', CH, C, true], ['keikyu', 'Keikyu', CH, C, true], ['seibu', 'Seibu', CH, C, true],
  ['yokosub', 'YokohamaMunicipal', STD, T, true], ['keisei', 'Keisei', STD, T, false],
  ['tx', 'MIR', STD, T, true], ['rinkai', 'TWR', STD, T, true],
  ['tamamono', 'TamaMonorail', STD, T, true], ['yurikamome', 'Yurikamome', STD, T, true],
  ['sotetsu', 'Sotetsu', CH, C, true], ['odakyu', 'Odakyu', CH, C, false]];
const codes = {};
// 同時接続の上限(既定8)。事業者を並列に回してもODPTへの同時リクエストはここで抑える。
const CONC = Math.max(1, +(process.env.ODPT_CONCURRENCY || 8));
let inFlight = 0; const waiters = [];
const acquire = () => inFlight < CONC ? (inFlight++, Promise.resolve()) : new Promise(r => waiters.push(r));
const release = () => { const n = waiters.shift(); if (n) n(); else inFlight--; };
// 再試行は最大4回・待ちは指数(1,2,4秒)+ゆらぎ、Retry-Afterがあれば尊重(上限20秒)。
// 従来は6回・最大25秒待ちで、429が数百件出ると待ち時間だけで数十分になっていた。
const get = async url => {
  for (let i = 0; i < 4; i++) {
    let wait = Math.min(2 ** i, 8) * 1000 + Math.random() * 500;
    try {
      await acquire();
      let r; try { r = await fetch(url); } finally { release(); }
      if (r.ok) return await r.json();
      codes[r.status] = (codes[r.status] || 0) + 1;
      if (r.status === 404) return [];
      const ra = +(r.headers.get('retry-after') || 0);
      if (ra) wait = Math.min(ra * 1000, 20000);
      if (i === 3) console.log('giving up', r.status, url.replace(/consumerKey=.*/, 'KEY'));
    } catch (e) { codes[e.code || 'err'] = (codes[e.code || 'err'] || 0) + 1; }
    if (i < 3) await new Promise(r => setTimeout(r, wait));
  }
  return null;
};
// BUILD_PART=timetable の日は運賃取得を省く(運賃改定は稀。週1回+手動で全取得)。
const PART = process.env.BUILD_PART || 'all';
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const x = items[i++]; await fn(x); } })); }
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? +m[1] * 60 + +m[2] : null; };
const calOf = s => /Weekday$/.test(s || '') ? 'w' : /(SaturdayHoliday|Holiday)$/.test(s || '') ? 'h' : null;
const normName = s => String(s || '').replace(/[〈(（].*?[〉)）]/g, '').replace(/ヶ/g, 'ケ').replace(/駅$/, '').trim();

// ODPT路線ID -> アプリの路線ID(scripts/build-network.mjs の lineFor と同じ対応付け)
const RID_MAP = { 'Keisei.Main': 'keisei-main', 'Keisei.Oshiage': 'keisei-oshiage', 'Keisei.Kanamachi': 'keisei-kanamachi', 'Keisei.Chiba': 'keisei-chiba', 'Keisei.Chihara': 'keisei-chihara', 'Keisei.HigashiNarita': 'keisei-higashinarita', 'Keisei.NaritaSkyAccess': 'keisei-narita-airport', 'Keisei.Matsudo': 'keisei-matsudo', 'SaitamaRailway.SaitamaRailway': 'srr', 'Enoden.Enoden': 'enoden', 'Hokuso.Hokuso': 'hokuso', 'Minatomirai.Minatomirai': 'minatomirai', 'SaitamaTransit.NewShuttle': 'shuttle' };
const OP_CO = { Keisei: 'keisei', SaitamaRailway: 'srr', Hokuso: 'hokuso', ToyoRapid: 'toyo', Minatomirai: 'mm21', YokohamaSeaside: 'seaside', ChibaMonorail: 'chibamono', Enoden: 'enoden', ShonanMonorail: 'shonanmono', SaitamaTransit: 'shuttle', Ryutetsu: 'ryutetsu', KantoRailway: 'kanto', Chichibu: 'chichibu', Jomo: 'joumo', Joshin: 'joshin', WataraseKeikoku: 'watarase', Yagan: 'yagan', IzuHakone: 'izuhakone', OdakyuHakone: 'hakone', Shibayama: 'shibayama', Choshi: 'choshi', Kominato: 'kominato', Isumi: 'isumi', Yamaman: 'yamaman', Sotetsu: 'sotetsu', Odakyu: 'odakyu', Yurikamome: 'yurikamome', TokyoMetro: 'tm', Toei: 'toei', Tokyu: 'tokyu', Keio: 'keio', Tobu: 'tobu', Keikyu: 'keikyu', Seibu: 'seibu' };
function lineFor(rid, title) {
  const exact = LINES.find(l => l.odpt === rid); if (exact) return exact.id;
  const m = /^odpt\.Railway:([^.]+)\.(.+)$/.exec(rid || ''); if (!m) return null;
  if (m[1] === 'JR-East') return JR_MAP[m[2]] || null;
  if (INFO_MAP[m[2]]) return INFO_MAP[m[2]];
  if (m[1] === 'TWR') return 'rinkai'; if (m[1] === 'MIR') return 'tx';
  if (m[1] === 'TamaMonorail') return 'tama-mono';
  if (m[1] === 'YokohamaMunicipal') return /Green/.test(m[2]) ? 'yokosub-green' : 'yokosub-blue';
  if (RID_MAP[`${m[1]}.${m[2]}`]) return RID_MAP[`${m[1]}.${m[2]}`];
  const co = OP_CO[m[1]] || Object.keys(COMPANIES).find(k => k === m[1].toLowerCase().replace(/[^a-z]/g, '')) || null;
  if (co) {
    const mine = LINES.filter(x => x.co === co);
    if (mine.length === 1) return mine[0].id;
    const t = (title || '').replace(/線.*$/, '線');
    const l = mine.find(x => x.ja === title || x.ja === t || (x.alt || []).includes(title) || (x.alt || []).includes(t) || (title || '').endsWith(x.ja));
    if (l) return l.id;
  }
  return null;
}

// 列車種別: ODPTの odpt:trainType 末尾と odpt:trainName から日本語種別名を作る。
// 対応表に無い種別は名乗らない(null)。有料列車(特急・ライナー等)は通常候補に
// 混ぜないよう paid フラグを立てる。Fライナーは追加料金なしなので例外。
const TYPE_JA = { Local: '各駅停車', Rapid: '快速', Express: '急行', SemiExpress: '準急',
  RapidExpress: '快速急行', LimitedExpress: '特急', SemiLimitedExpress: '準特急',
  CommuterRapid: '通勤快速', CommuterExpress: '通勤急行', CommuterSemiExpress: '通勤準急',
  SpecialRapid: '新快速', ChuoSpecialRapid: '中央特快', OmeSpecialRapid: '青梅特快',
  CommuterSpecialRapid: '通勤特別快速', HolidayRapid: 'ホリデー快速', SectionRapid: '区間快速',
  SectionExpress: '区間急行', SectionSemiExpress: '区間準急', AirportExpress: 'エアポート急行',
  RapidLimitedExpress: '快速特急', CommuterLimitedExpress: '通勤特急', Liner: 'ライナー' };
// 廃止済み種別が古いODPTデータに残っていても表示・集計しない。
// 京葉線の通勤快速は2024-03-16改正で廃止(現行は快速と各駅停車)。
const ABOLISHED_TYPES = new Set(['jr-keiyo|CommuterRapid']);
function trainTypeOf(t, lineId = null) {
  const name = t['odpt:trainName']?.ja || (typeof t['odpt:trainName'] === 'string' ? t['odpt:trainName'] : '');
  const suffix = String(t['odpt:trainType'] || '').split('.').pop();
  if (ABOLISHED_TYPES.has(`${lineId}|${suffix}`)) return { ja: null, paid: true, abolished: true };
  // 列車名が種別を兼ねるもの(TJライナー・川越特急・Fライナー等)は列車名を優先する
  const ja = /ライナー|特急|ホームウェイ|S-TRAIN/.test(name) && name.length <= 14 ? name : (TYPE_JA[suffix] || null);
  const paid = !/Fライナー|F-Liner/.test(name + suffix)
    && (/ライナー|ホームウェイ|S-TRAIN|スカイライナー|成田エクスプレス/.test(name)
      || /LimitedExpress|Liner|Homeway|Skyliner|NaritaExpress/.test(suffix));
  return { ja, paid };
}
// 区間実測時間の集計: segObs[lineId][cal]['from|to'] = [分,...]
// 停車パターンの集計: patObs[lineId][cal][key] = {t, paid, n, stops}
// 種別をまたいだ最速ペアの継ぎ接ぎ(存在しない停車パターン)を避けるため、
// 列車時刻表の停車駅列そのものを種別ごとに数える。
const segObs = {}, patObs = {}, coverage = {};
function observePattern(lineId, cal, type, stops) {
  if (!lineId || !cal || stops.length < 2) return;
  const names = stops.map(s => normName(s.name)).filter(Boolean);
  if (names.length < 2) return;
  const key = `${type.ja || ''}|${type.paid ? 1 : 0}|${names.join('>')}`;
  const byCal = (patObs[lineId] ||= {})[cal] ||= {};
  const cur = byCal[key] ||= { t: type.ja, paid: type.paid, n: 0, stops: names };
  cur.n++;
}
function observeStops(lineId, cal, stops) {
  // stops: [{name, arr, dep}] 時刻順。日またぎは +1440 で補正する。
  if (!lineId || !cal || stops.length < 2) return 0;
  let day = 0, prev = null, n = 0;
  const seq = stops.map(s => {
    let t = s.dep ?? s.arr; if (t == null) return null;
    if (prev != null && prev - (t + day) > 720) day += 1440;
    const dep = s.dep != null ? s.dep + day : null, arr = s.arr != null ? s.arr + day : null;
    prev = dep ?? arr;
    return { name: normName(s.name), arr, dep };
  }).filter(s => s && s.name);
  for (let i = 0; i + 1 < seq.length; i++) {
    const a = seq[i], b = seq[i + 1];
    if (a.name === b.name || a.dep == null) continue;
    const mins = (b.arr ?? b.dep) - a.dep;
    if (!(mins >= 1 && mins <= 90)) continue;
    const byCal = (segObs[lineId] ||= {})[cal] ||= {};
    (byCal[`${a.name}|${b.name}`] ||= []).push(mins); n++;
  }
  return n;
}

const fares = {}, tt = {};
// 行先駅IDの末尾(ローマ字) -> 駅名。全事業者分を集めて、直通先の駅名解決に使う。
// 駅時刻表の destinationStation は他社駅だと自社の駅名表に無く、従来は
// 'MotomachiChukagai' のようなローマ字のまま残って表示側で方向判定できず落ちていた。
const allNames = new Map();
const noteStationNames = stations => {
  for (const s of stations || []) {
    const nm = s['odpt:stationTitle']?.ja, suffix = String(s['owl:sameAs'] || '').split('.').pop();
    if (nm && suffix && !allNames.has(suffix)) allNames.set(suffix, nm);
  }
};
// 時刻表は取らないが駅名だけ必要な事業者(直通先の行先解決用)
const NAME_ONLY_OPS = ['Minatomirai', 'SaitamaRailway', 'Hokuso', 'ToyoRapid', 'YokohamaSeaside',
  'ChibaMonorail', 'Enoden', 'ShonanMonorail', 'SaitamaTransit', 'Ryutetsu', 'KantoRailway',
  'Chichibu', 'Jomo', 'Joshin', 'WataraseKeikoku', 'Yagan', 'IzuHakone', 'OdakyuHakone',
  'Shibayama', 'Choshi', 'Kominato', 'Isumi', 'Yamaman', 'TokyoMonorail'];
await pool(NAME_ONLY_OPS, 4, async op => {
  for (const [base, key] of [[STD, T], [CH, C]]) {
    if (!key) continue;
    const arr = await get(`${base}odpt:Station?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${key}`);
    if (arr?.length) { noteStationNames(arr); return; }
  }
});
// 事業者は4並列(同時接続は get のセマフォで上限8)。逐次だと16事業者分が直列に積み上がる。
const tAll = Date.now();
await pool(OPS, 4, async ([co, op, base0, key0, wantFare]) => { const tOp = Date.now();
  let base = base0, key = key0;
  if (!key) { console.log(co, 'skip (no token)'); return; }
  const A = o => `${base}${o}${o.includes('?') ? '&' : '?'}acl:consumerKey=${key}`;
  let stations = await get(A(`odpt:Station?odpt:operator=odpt.Operator:${op}`)) || [];
  if (!stations.length) { // 標準/チャレンジのどちらに載っているか分からない事業者は反対側も試す
    const altBase = base === STD ? CH : STD, altKey = base === STD ? C : T;
    if (altKey) {
      const alt = await get(`${altBase}odpt:Station?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${altKey}`) || [];
      if (alt.length) { stations = alt; base = altBase; key = altKey; console.log(co, 'using', base === STD ? 'standard' : 'challenge', 'API'); }
    }
  }
  const name = new Map(stations.map(s => [s['owl:sameAs'], s['odpt:stationTitle']?.ja]).filter(x => x[1]));
  noteStationNames(stations);
  let nf = 0, nt = 0, fail = 0, nTrain = 0, nSeg = 0;
  const F = fares[co] = {};
  const unmapped = new Set();
  // 駅時刻表の列車番号から停車順を復元するための受け皿(TrainTimetableが無い事業者用)
  const byTrainNumber = new Map();
  await pool(stations, 8, async s => {
    const id = s['owl:sameAs'], nm = name.get(id); if (!nm) return;
    if (wantFare && PART !== 'timetable') {
      const arr = await get(A(`odpt:RailwayFare?odpt:fromStation=${id}`));
      if (!arr) fail++; else for (const f of arr) {
        const to = name.get(f['odpt:toStation']); if (!to || f['odpt:ticketFare'] == null) continue;
        const k = nm < to ? `${nm}|${to}` : `${to}|${nm}`; if (!F[k]) { F[k] = [f['odpt:ticketFare'], f['odpt:icCardFare'] ?? f['odpt:ticketFare']]; nf++; }
      }
    }
    const arr = await get(A(`odpt:StationTimetable?odpt:station=${id}`));
    if (!arr) { fail++; return; }
    const out = tt[`${co}|${nm}`] ||= [];
    for (const t of arr) {
      const cal = calOf(t['odpt:calendar']); if (!cal) continue;
      const lineId = lineFor(t['odpt:railway'], null);
      const byDest = {};
      for (const o of t['odpt:stationTimetableObject'] || []) {
        const dep = hm(o['odpt:departureTime']), arrT = hm(o['odpt:arrivalTime']);
        if (o['odpt:trainNumber'] && lineId) {
          const k = `${lineId}|${cal}|${o['odpt:trainNumber']}`;
          (byTrainNumber.get(k) || byTrainNumber.set(k, []).get(k)).push({ name: nm, arr: arrT, dep });
        }
        if (dep == null) continue;
        const dest = (o['odpt:destinationStation'] || [])[0]; const dn = name.get(dest) || (dest || '').split('.').pop();
        // 種別も一緒に持つ(次の電車表示で種別を出し、有料ライナーを除くため)
        const ty = trainTypeOf(o, lineId);
        // 路線IDと方向も持つ。時刻表キーは「会社|駅」だけなので、これが無いと
        // 渋谷の埼京線次発に山手線大崎行が混ざるような他路線混入を防げない。
        // 方向(odpt:railDirection)は行先が当該路線の駅順に無い直通列車の
        // 方向判定に使う(山手線の内回り/外回り判定もこれが前提)。
        const dir = String(o['odpt:railDirection'] || '').replace(/^odpt\.RailDirection:/, '');
        (byDest[`${dn}\t${ty.ja || ''}\t${ty.paid ? 1 : 0}\t${lineId || ''}\t${dir}`] ||= []).push(dep);
      }
      for (const [k, mins] of Object.entries(byDest)) {
        const [dn, ja, paid, lid, dir] = k.split('\t');
        // 行形式: [行先, 曜日区分, 発時刻列, 種別, 有料, 路線ID, 方向]
        // 旧表示側は先頭5列だけ読むので後方互換。新表示側は6列目以降があれば使う。
        const row = [dn, cal, mins.sort((a, b) => a - b).map((m, i, a) => i ? m - a[i - 1] : m).join(','),
          ja || '', paid === '1' ? 1 : 0, lid || '', dir || ''];
        out.push(row); nt++;
      }
    }
  });
  // 列車時刻表: 路線×曜日区分ごとに取得(1000件上限に当たらないよう分割)。
  // 停車駅ペアの発→着を区間実測時間として集計する。
  const railways = await get(A(`odpt:Railway?odpt:operator=odpt.Operator:${op}`)) || [];
  await pool(railways, 8, async r => {
    const rid = r['owl:sameAs'], lineId = lineFor(rid, r['dc:title']);
    if (!lineId) { unmapped.add(rid); return; }
    for (const [cal, calId] of [['w', 'odpt.Calendar:Weekday'], ['h', 'odpt.Calendar:SaturdayHoliday']]) {
      let arr = await get(A(`odpt:TrainTimetable?odpt:railway=${rid}&odpt:calendar=${calId}`));
      if (arr && arr.length >= 1000) console.log(co, rid, cal, 'WARNING 1000件上限の可能性');
      if (!arr?.length && cal === 'w') { // 曜日区分の付け方が違う事業者は無指定で取り、区分は各列車の値で分ける
        arr = await get(A(`odpt:TrainTimetable?odpt:railway=${rid}`));
        if (arr?.length) console.log(co, rid, 'train timetable without calendar filter:', arr.length);
      }
      for (const t of arr || []) {
        const c = calOf(t['odpt:calendar']) || cal;
        const stops = (t['odpt:trainTimetableObject'] || []).map(o => {
          const sid = o['odpt:station'] || o['odpt:departureStation'] || o['odpt:arrivalStation'];
          return { name: name.get(sid), arr: hm(o['odpt:arrivalTime']), dep: hm(o['odpt:departureTime']) };
        }).filter(s => s.name && (s.arr != null || s.dep != null));
        const ty = trainTypeOf(t, lineId);
        // 廃止種別は停車パターンだけでなく区間ペア時間の集計からも除く
        if (stops.length > 1 && !ty.abolished) { nTrain++; nSeg += observeStops(lineId, c, stops); observePattern(lineId, c, ty, stops); }
      }
    }
  });
  if (byTrainNumber.size) {
    // 列車時刻表が無い路線・曜日区分だけ、駅時刻表の列車番号から停車順を復元する。
    // 事業者単位で判定すると、他路線で実測が取れた事業者(JR等)では
    // 列車時刻表の無い路線(総武本線等)が推定のまま残ってしまう。
    // 既に実測がある路線・曜日区分は二重集計を避けて触らない。
    let nRecon = 0; const reconLines = new Set();
    // 復元開始時点で実測が無い路線・曜日区分を先に確定する
    // (復元で segObs が生まれた直後に同路線の残りの列車を止めないため)
    const missing = new Set([...byTrainNumber.keys()].map(k => k.split('|').slice(0, 2).join('|'))
      .filter(lc => { const [l, c] = lc.split('|'); return !segObs[l]?.[c]; }));
    for (const [k, stops] of byTrainNumber) {
      const [lineId, cal] = k.split('|');
      if (!missing.has(`${lineId}|${cal}`)) continue;
      stops.sort((a, b) => (a.dep ?? a.arr) - (b.dep ?? b.arr));
      const n = observeStops(lineId, cal, stops);
      if (n) { nRecon += n; reconLines.add(`${lineId}/${cal}`); }
    }
    if (nRecon) { nSeg += nRecon; console.log(co, 'segment times reconstructed from station timetables:', nRecon, [...reconLines].join(',')); }
  }
  coverage[co] = { stations: stations.length, timetableRows: nt, trains: nTrain, segmentObs: nSeg, unmappedRailways: [...unmapped] };
  console.log(co, Math.round((Date.now() - tOp) / 1000) + 's', 'stations', stations.length, 'fares', nf, 'timetable rows', nt, 'trains', nTrain, 'segment obs', nSeg, 'unmapped', [...unmapped].join(','), 'failed', fail, JSON.stringify(codes));
});
for (const k of Object.keys(fares)) if (!Object.keys(fares[k]).length) delete fares[k];
// 中央値に集計(観測2件以上、または1件でも採用。外れ値に強い中央値を使う)
const seg = {};
for (const [lineId, byCal] of Object.entries(segObs)) {
  seg[lineId] = {};
  for (const [cal, pairs] of Object.entries(byCal)) {
    seg[lineId][cal] = {};
    for (const [pair, arr] of Object.entries(pairs)) {
      arr.sort((a, b) => a - b);
      seg[lineId][cal][pair] = [arr[Math.floor(arr.length / 2)], arr.length];
    }
  }
}
// 停車パターンは本数4本以上・路線×曜日ごとに上位32件まで(サイズ抑制)。
// 有料パターンも paid フラグ付きで残すが、アプリ側の通常候補では使わない。
const pat = {};
for (const [lineId, byCal] of Object.entries(patObs)) {
  pat[lineId] = {};
  for (const [cal, m] of Object.entries(byCal)) {
    const list = Object.values(m).filter(p => p.n >= 4).sort((a, b) => b.n - a.n).slice(0, 32);
    if (list.length) pat[lineId][cal] = list;
  }
  if (!Object.keys(pat[lineId]).length) delete pat[lineId];
}
// 行先のローマ字IDを全事業者の駅名表で解決する(直通先が他社の駅の場合)。
// 解決できなかったものは件数を出して気づけるようにする。
{
  let resolved = 0; const unresolved = new Map();
  for (const rows of Object.values(tt)) for (const r of rows) {
    if (r[0] && /^[\x00-\x7F]+$/.test(r[0])) {
      const nm = allNames.get(r[0]);
      if (nm) { r[0] = nm; resolved++; }
      else unresolved.set(r[0], (unresolved.get(r[0]) || 0) + 1);
    }
  }
  console.log('destination names resolved', resolved, 'unresolved',
    [...unresolved.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([k, v]) => `${k}:${v}`).join(' '));
}
// ODPT運賃データの既知の誤りの上書き(公式確認済み)。綾瀬⇔北千住は特定運賃
// きっぷ160/IC155(東京メトロ営業のご案内2026-03-14現在)だがODPTは150/146。
if (fares.tm) for (const k of Object.keys(fares.tm)) if (k.split('|').sort().join('|') === '北千住|綾瀬') fares.tm[k] = [160, 155];
const stamp = new Date().toISOString();
if (PART !== 'timetable') await writeFile(new URL('../data/fares.json', import.meta.url), JSON.stringify({ updatedAt: stamp, fares }));
await writeFile(new URL('../data/timetable.json', import.meta.url), JSON.stringify({ updatedAt: stamp, tt }));
await writeFile(new URL('../data/segment-times.json', import.meta.url), JSON.stringify({ updatedAt: stamp, seg, pat, coverage }));
console.log('total', Math.round((Date.now() - tAll) / 1000) + 's', 'part', PART);
console.log('written', 'segment lines', Object.keys(seg).length, 'pattern lines', Object.keys(pat).length);
