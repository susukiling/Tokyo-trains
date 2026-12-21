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
const get = async url => { for (let i = 0; i < 6; i++) { try { const r = await fetch(url); if (r.ok) return await r.json(); codes[r.status] = (codes[r.status] || 0) + 1; if (r.status === 404) return []; if (i === 5) console.log('giving up', r.status, url.replace(/consumerKey=.*/, 'KEY')); } catch (e) { codes[e.code || 'err'] = (codes[e.code || 'err'] || 0) + 1; } await new Promise(r => setTimeout(r, 1000 * (i + 1) ** 2)); } return null; };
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

// 区間実測時間の集計: segObs[lineId][cal]['from|to'] = [分,...]
const segObs = {}, coverage = {};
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
for (const [co, op, base0, key0, wantFare] of OPS) {
  let base = base0, key = key0;
  if (!key) { console.log(co, 'skip (no token)'); continue; }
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
  let nf = 0, nt = 0, fail = 0, nTrain = 0, nSeg = 0;
  const F = fares[co] = {};
  const unmapped = new Set();
  // 駅時刻表の列車番号から停車順を復元するための受け皿(TrainTimetableが無い事業者用)
  const byTrainNumber = new Map();
  await pool(stations, 3, async s => {
    const id = s['owl:sameAs'], nm = name.get(id); if (!nm) return;
    if (wantFare) {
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
        (byDest[dn] ||= []).push(dep);
      }
      for (const [dn, mins] of Object.entries(byDest)) { out.push([dn, cal, mins.sort((a, b) => a - b).map((m, i, a) => i ? m - a[i - 1] : m).join(',')]); nt++; }
    }
  });
  // 列車時刻表: 路線×曜日区分ごとに取得(1000件上限に当たらないよう分割)。
  // 停車駅ペアの発→着を区間実測時間として集計する。
  const railways = await get(A(`odpt:Railway?odpt:operator=odpt.Operator:${op}`)) || [];
  await pool(railways, 3, async r => {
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
        if (stops.length > 1) { nTrain++; nSeg += observeStops(lineId, c, stops); }
      }
    }
  });
  if (!nSeg && byTrainNumber.size) { // 列車時刻表が取れなかった事業者は駅時刻表の列車番号から復元
    for (const [k, stops] of byTrainNumber) {
      const [lineId, cal] = k.split('|');
      stops.sort((a, b) => (a.dep ?? a.arr) - (b.dep ?? b.arr));
      nSeg += observeStops(lineId, cal, stops);
    }
    if (nSeg) console.log(co, 'segment times reconstructed from station timetables:', nSeg);
  }
  coverage[co] = { stations: stations.length, timetableRows: nt, trains: nTrain, segmentObs: nSeg, unmappedRailways: [...unmapped] };
  console.log(co, 'stations', stations.length, 'fares', nf, 'timetable rows', nt, 'trains', nTrain, 'segment obs', nSeg, 'unmapped', [...unmapped].join(','), 'failed', fail, JSON.stringify(codes));
}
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
const stamp = new Date().toISOString();
await writeFile(new URL('../data/fares.json', import.meta.url), JSON.stringify({ updatedAt: stamp, fares }));
await writeFile(new URL('../data/timetable.json', import.meta.url), JSON.stringify({ updatedAt: stamp, tt }));
await writeFile(new URL('../data/segment-times.json', import.meta.url), JSON.stringify({ updatedAt: stamp, seg, coverage }));
console.log('written', 'segment lines', Object.keys(seg).length);
