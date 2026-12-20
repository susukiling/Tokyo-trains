// 経路の所要時間モデル。
// 優先順位: (1) 列車時刻表から作った停車駅ペアの実測時間(segment-times.json)
//           (2) 駅時刻表の発時刻列を区間両端で突き合わせた時間(同じ行き先の列車が
//               両端を何分差で発車するか。急行・快速の停車パターンを拾える)
//           (3) 駅間距離(JR営業キロ / 座標)からの推定
//           (4) 駅数×路線種別の目安(従来方式、最後の受け皿)
// 既存の timetable.json は「会社|駅名 -> [行き先, 曜日区分, 発時刻列]」で、
// 路線・列車種別・到着時刻を持たないため、(2)は行き先を当該路線の先方駅に
// 限定して他路線の列車の混入を避け、支持率が十分なピークだけ採用する。
import { LINE_BY_ID } from './lines.js';
import { norm, minPerStop, isMetroLine, SAME_NAME_GROUPS } from './route.js';

const RAPID = new Set(['jr-takasaki', 'jr-utsunomiya', 'jr-tokaido', 'jr-yokosuka',
  'jr-shonan-shinjuku', 'jr-ueno-tokyo', 'jr-saikyo', 'jr-chuo-rapid', 'jr-sobu-rapid', 'jr-joban-rapid']);
const havKm = (a, b) => { const R = 6371, p = Math.PI / 180, h = Math.sin((b[0] - a[0]) * p / 2) ** 2 + Math.cos(a[0] * p) * Math.cos(b[0] * p) * Math.sin((b[1] - a[1]) * p / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
// 距離推定: 停車・加減速の固定分 + 距離×(巡航速度の逆数)。駅数目安から大きく外れないよう上下限で挟む。
const distParams = id => isMetroLine(id) ? [0.55, 0.95] : RAPID.has(id) ? [1.6, 0.8] : id.startsWith('jr-') ? [0.8, 0.9] : [0.65, 0.9];

export function createDuration({ net = null, tt = null, segTimes = null, jrKm = null, cal = null } = {}) {
  const todayCal = cal || ([0, 6].includes(new Date().getDay()) ? 'h' : 'w');
  const cache = new Map();
  // JR営業キロの隣接駅距離(0.1km単位)。同名駅の誤接続を避けるため、
  // 実際にネットワーク上で隣り合う駅ペアにだけ使う。
  const jrAdj = new Map();
  if (jrKm?.lines) for (const v of Object.values(jrKm.lines)) {
    const st = v.st || [];
    for (let i = 0; i + 1 < st.length; i++) {
      const a = norm(st[i][0]), b = norm(st[i + 1][0]), km = Math.abs(st[i][1] - st[i + 1][1]) / 10;
      if (!a || !b || !(km > 0) || km > 40) continue;
      const k = [a, b].sort().join('|');
      if (!jrAdj.has(k) || km < jrAdj.get(k)) jrAdj.set(k, km);
    }
  }
  const edgeKm = (line, aRaw, bRaw) => {
    const a = norm(aRaw), b = norm(bRaw);
    if (LINE_BY_ID[line]?.co === 'jre') { const km = jrAdj.get([a, b].sort().join('|')); if (km) return km; }
    if (SAME_NAME_GROUPS[a] || SAME_NAME_GROUPS[b]) return null; // 同名別駅は座標が1つしかなく信用できない
    const ca = net?.rawCoords?.get(aRaw) || net?.coords?.get(a), cb = net?.rawCoords?.get(bRaw) || net?.coords?.get(b);
    if (!ca || !cb) return null;
    const km = havKm(ca, cb) * 1.15; // 直線距離→線路長の粗い補正
    return km > 0.05 && km < 40 ? km : null;
  };
  const edgeEstimate = (line, aRaw, bRaw) => {
    const base = minPerStop(line), km = edgeKm(line, aRaw, bRaw);
    if (km == null) return { mins: base, source: 'stops' };
    const [fix, per] = distParams(line);
    return { mins: Math.min(base * 1.8, Math.max(base * 0.65, fix + km * per)), source: 'distance' };
  };
  const pairTime = (line, aRaw, bRaw) => {
    const m = segTimes?.seg?.[line]; if (!m) return null;
    const k = `${norm(aRaw)}|${norm(bRaw)}`;
    const v = m[todayCal]?.[k] ?? m[todayCal === 'w' ? 'h' : 'w']?.[k] ?? m[k];
    const mins = Array.isArray(v) ? v[0] : v;
    return mins > 0 ? mins : null;
  };
  // 駅時刻表の発時刻列マッチング。行き先が当該路線の先方駅である列車だけを使う。
  const endpointMatch = (line, stations) => {
    if (!tt || !net?.lines?.[line] || stations.length < 2) return null;
    const co = LINE_BY_ID[line]?.co; if (!co) return null;
    const order = net.lines[line].map(norm), from = norm(stations[0]), to = norm(stations.at(-1));
    const i = order.indexOf(from), j = order.indexOf(to); if (i < 0 || j < 0 || i === j) return null;
    const step = j > i ? 1 : -1, beyond = new Set();
    for (let k = j; k >= 0 && k < order.length; k += step) beyond.add(order[k]);
    const rowsA = tt.get(`${co}|${from}`), rowsB = tt.get(`${co}|${to}`);
    if (!rowsA || !rowsB) return null;
    const decode = enc => { let m = 0; return enc.split(',').map(Number).map(d => m += d); };
    const prior = (stations.length - 1) * minPerStop(line);
    const lo = Math.max(1, Math.floor(prior * 0.45)), hi = Math.ceil(prior * 1.7 + 5);
    const counts = new Map(); let total = 0;
    for (const c of ['w', 'h']) {
      const depB = new Map();
      for (const [dn, cc, enc] of rowsB) if (cc === c && beyond.has(norm(dn))) depB.set(norm(dn), new Set(decode(enc)));
      for (const [dn, cc, enc] of rowsA) {
        if (cc !== c || !depB.has(norm(dn))) continue;
        const bs = depB.get(norm(dn));
        for (const t of decode(enc)) {
          if (t < 300 || t >= 1440) continue; total++;
          for (let d = lo; d <= hi; d++) if (bs.has(t + d)) counts.set(d, (counts.get(d) || 0) + 1);
        }
      }
    }
    if (!total) return null;
    const [delta, peak] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0] || [null, 0];
    // 周期パターンによる偽ピークを避けるため、支持数と支持率の両方を要求する
    if (delta == null || !((peak >= 40 && peak / total >= 0.12) || (peak >= 20 && peak / total >= 0.18) || (peak >= 12 && peak / total >= 0.25))) return null;
    return { mins: delta, source: 'station-timetable', support: peak, total };
  };
  // 1区間(同一路線の乗車〜降車)の所要分。停車駅ペアの実測時間を
  // 動的計画法でつなぐので、急行が途中駅を飛ばす分も反映される。
  function segMinutes(seg) {
    const stations = seg.stations?.length > 1 ? seg.stations : [seg.from, seg.to];
    const key = `${seg.line}|${stations.map(norm).join('>')}`;
    if (cache.has(key)) return cache.get(key);
    const n = stations.length - 1;
    // dp[k] = [時刻表でない辺の数, 分]。時刻表の辺を優先し、その中で最速を選ぶ
    const dp = Array.from({ length: n + 1 }, () => [Infinity, Infinity]); dp[0] = [0, 0];
    const src = Array(n + 1).fill(null);
    for (let a = 0; a < n; a++) {
      if (!isFinite(dp[a][1])) continue;
      for (let b = a + 1; b <= n; b++) {
        const pt = pairTime(seg.line, stations[a], stations[b]);
        let cand = null;
        if (pt != null) cand = [dp[a][0], dp[a][1] + pt, 'train-timetable'];
        else if (b === a + 1) { const e = edgeEstimate(seg.line, stations[a], stations[b]); cand = [dp[a][0] + 1, dp[a][1] + e.mins, e.source]; }
        if (cand && (cand[0] < dp[b][0] || (cand[0] === dp[b][0] && cand[1] < dp[b][1]))) { dp[b] = [cand[0], cand[1]]; src[b] = cand[2]; }
      }
    }
    let out = { mins: dp[n][1], source: dp[n][0] === 0 ? 'train-timetable' : (src[n] || 'stops'), fallbackEdges: dp[n][0], edges: n };
    // 列車時刻表の実測が無い区間は、駅時刻表マッチング(急行パターン込み)を試す
    if (out.fallbackEdges > 0) {
      const em = endpointMatch(seg.line, stations);
      if (em) out = { ...em, fallbackEdges: 0, edges: n };
    }
    if (!isFinite(out.mins)) out = { mins: n * minPerStop(seg.line), source: 'stops', fallbackEdges: n, edges: n };
    cache.set(key, out);
    return out;
  }
  // 経路全体: 乗車時間 + 乗換え待ち + 徒歩連絡。
  // 徒歩時間は Valhalla 事前計算(walking.json)の実測を使い、無ければ約4分と推定する。
  // wheelchair=true のときは速度を落とした推定時間(wcMins)を使う。
  function routeMinutes(r, wait = 5, { wheelchair = false } = {}) {
    let mins = 0; const sources = [];
    const walkMins = w => wheelchair ? (w.wcMins ?? (w.mins != null ? w.mins * 1.6 : 7)) : (w.mins ?? 4);
    r.segs.forEach((sg, i) => {
      const s = segMinutes(sg); mins += s.mins; sources.push(s.source);
      if (sg.walkBefore) { mins += walkMins(sg.walkBefore); if (i) mins += wait; }
      else if (i) mins += wait + (norm(r.segs[i - 1].to) !== norm(sg.from) ? (wheelchair ? 7 : 4) : 0);
    });
    if (r.walkAfter) mins += walkMins(r.walkAfter);
    return { mins: Math.round(mins), sources };
  }
  return { segMinutes, routeMinutes };
}
