// 経路の所要時間モデル。
// 優先順位: (1) 列車時刻表から集計した種別ごとの停車パターン(segment-times.json の pat。
//               有料ライナー・特急は通常候補に混ぜず、本数が少ない種別は頻度ペナルティで
//               川越特急・通勤快速のような少数派を代表時間にしない)
//           (2) 停車駅ペアの実測時間(segment-times.json)。ただし種別をまたいで
//               最速ペアだけをつなぐと存在しない停車パターンになる(例: 東上線で
//               川越特急+快速急行+TJライナーの継ぎ接ぎ)ため、通過ペアには
//               観測本数に応じたペナルティを付けて代表的な速さに寄せる
//           (3) 駅時刻表の発時刻列を区間両端で突き合わせた時間
//           (4) 駅間距離(JR営業キロ / 座標)からの推定
//           (5) 駅数×路線種別の目安(従来方式、最後の受け皿)
// segMinutes は {mins, source, stops, skipped, type} を返す。stops は実際に停まる駅
// (通過駅を含まない)、type は種別名が分かる場合だけ(分からなければ null で名乗らない)。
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

// hour: 代表種別を選ぶ基準時刻(0-23)。省略時は現在時刻。
// 通勤快速・通勤急行など「通勤」を含む種別は朝夕ラッシュ時だけ運転されるため、
// 昼間・深夜に代表時間として選ぶと実際には乗れない列車の時間になってしまう。
// 朝夕(6-10時、17-21時)以外は代表候補から外す(土休日データには元々ほぼ無い)。
export function createDuration({ net = null, tt = null, segTimes = null, jrKm = null, cal = null, hour = null } = {}) {
  const todayCal = cal || ([0, 6].includes(new Date().getDay()) ? 'h' : 'w');
  const refHour = hour == null ? new Date().getHours() : hour;
  const commuterHours = (refHour >= 6 && refHour < 10) || (refHour >= 17 && refHour < 21);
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
    return mins > 0 ? { mins, count: Array.isArray(v) ? (v[1] || 0) : 0 } : null;
  };
  const lineIdx = line => { const o = net?.lines?.[line]; return o ? new Map(o.map((s, i) => [norm(s), i])) : null; };
  // 種別ごとの停車パターンから、この区間を実際に走る列車の停車駅と時間を取る。
  // 平日/土休日で停車駅が変わる路線(中央線の高円寺・阿佐ケ谷・西荻窪等)があるため
  // 曜日区分は混ぜない。pat が無いデータでは null を返し、ペア方式に落とす。
  const patternTime = (seg, stations) => {
    const pats = segTimes?.pat?.[seg.line]?.[todayCal];
    if (!pats?.length) return null;
    const from = norm(stations[0]), to = norm(stations.at(-1));
    const segSet = new Set(stations.map(norm));
    const rawOf = new Map(stations.map(s => [norm(s), s]));
    let best = null;
    for (const p of pats) {
      if (p.paid || !(p.n >= 4) || !Array.isArray(p.stops)) continue; // 有料ライナー・特急は通常候補に入れない
      if (seg.line === 'jr-keiyo' && p.t === '通勤快速') continue; // 2024-03-16廃止。古いデータに残っても出さない
      if (!commuterHours && typeof p.t === 'string' && p.t.includes('通勤')) continue; // 通勤系は朝夕以外代表にしない
      const stops = p.stops.map(norm), i = stops.indexOf(from), j = stops.indexOf(to);
      if (i < 0 || j < 0 || i === j) continue;
      const sub = i < j ? stops.slice(i, j + 1) : stops.slice(j, i + 1).reverse();
      if (!sub.every(s => segSet.has(s))) continue; // 区間外の駅に停まるパターンは別経路
      let mins = 0, ok = true;
      const segNorm = stations.map(norm);
      for (let a = 0; a + 1 < sub.length; a++) {
        const pt = pairTime(seg.line, sub[a], sub[a + 1]);
        if (pt) { mins += pt.mins; continue; }
        // パターン停車駅同士のペアが無い場合は、その間の駅ペアを連結して時間を出す
        // (距離推定の上限で頭打ちになると、川越特急のような少数派が異常に速く見えるため)
        const ia = segNorm.indexOf(sub[a]), ib = segNorm.indexOf(sub[a + 1]);
        const lo = Math.min(ia, ib), hi = Math.max(ia, ib);
        const dp2 = Array(hi - lo + 1).fill(Infinity); dp2[0] = 0;
        for (let x = lo; x < hi; x++) {
          if (!isFinite(dp2[x - lo])) continue;
          for (let y = x + 1; y <= hi; y++) {
            const q = pairTime(seg.line, stations[ia < ib ? x : hi - (x - lo)], stations[ia < ib ? y : hi - (y - lo)]);
            if (q) dp2[y - lo] = Math.min(dp2[y - lo], dp2[x - lo] + q.mins);
            else if (y === x + 1) dp2[y - lo] = Math.min(dp2[y - lo], dp2[x - lo] + edgeEstimate(seg.line, stations[x], stations[y]).mins);
          }
        }
        if (!isFinite(dp2[hi - lo])) { ok = false; break; }
        mins += dp2[hi - lo];
      }
      if (!ok || !(mins > 0)) continue;
      // 本数が少ない種別(川越特急・通勤快速等)を代表にしない頻度ペナルティ
      // ペア時間は分単位の中央値で、辺の数だけ切り上げが積もるため少し引く
      mins = Math.max(1, mins - 0.25 * (sub.length - 1));
      const score = mins + 60 / p.n;
      const type = p.t === '通勤特快' ? '通勤特別快速' : (p.t || null); // JR公式の種別名
      if (!best || score < best.score) best = { score, mins, stops: sub.map(s => rawOf.get(s)), type, patternN: p.n };
    }
    return best;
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
    // 新形式の時刻表(6列目=路線ID)では他路線の列車を混ぜない。旧形式は従来どおり
    const ALIAS = { 'tm-marunouchi-branch': 'tm-marunouchi', 'tobu-isesaki-oshiage': 'tobu-isesaki',
      'toei-oedo-branch': 'toei-oedo', 'jr-keiyo-nishifuna': 'jr-keiyo' };
    const lineOk = lid => !lid || lid === line || ALIAS[line] === lid || ALIAS[lid] === line
      || (line === 'jr-ueno-tokyo' && ['jr-takasaki', 'jr-utsunomiya', 'jr-tokaido', 'jr-joban-rapid'].includes(lid))
      // 武蔵野線延伸区間(西船橋〜海浜幕張)の駅時刻表は京葉線IDで載る。
      // 行先は beyond(武蔵野線の先方駅)で絞るので東京行等は混ざらない。
      || (line === 'jr-musashino' && lid === 'jr-keiyo'
        && stations.every(s => ['西船橋', '南船橋', '新習志野', '幕張豊砂', '海浜幕張'].includes(norm(s))));
    for (const c of ['w', 'h']) {
      const depB = new Map();
      for (const [dn, cc, enc, , , lid] of rowsB) if (cc === c && lineOk(lid) && beyond.has(norm(dn))) depB.set(norm(dn), new Set(decode(enc)));
      for (const [dn, cc, enc, , , lid] of rowsA) {
        if (cc !== c || !lineOk(lid) || !depB.has(norm(dn))) continue;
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
    // (1) 種別ごとの停車パターンがあればそれを最優先する(存在しない停車を作らない)
    const pat = patternTime(seg, stations);
    if (pat) {
      const out = { mins: pat.mins, source: 'train-pattern', fallbackEdges: 0, edges: n,
        stops: pat.stops, skipped: stations.length - pat.stops.length, type: pat.type, patternN: pat.patternN };
      cache.set(key, out);
      return out;
    }
    // (2) 停車駅ペアのDP。通過ペア(途中駅を飛ばす辺)には観測本数に応じた
    // ペナルティを付け、少数派の最速ペアの継ぎ接ぎで非現実的に速くならないようにする。
    // 表示する分はペナルティを除いた実測の合計。
    const idx = lineIdx(seg.line);
    const skipPenalty = (aRaw, bRaw, count) => {
      if (!idx) return 0;
      const ia = idx.get(norm(aRaw)), ib = idx.get(norm(bRaw));
      if (ia == null || ib == null) return 0;
      const gap = Math.abs(ib - ia) - 1; // 通過する駅数
      if (gap <= 0) return 0;
      const rarity = count >= 20 ? 0 : count >= 10 ? 3 : count >= 5 ? 8 : 14;
      return rarity + Math.max(0, gap - 4);
    };
    // dp[k][s] = [時刻表でない辺の数, 選択コスト, 実測分]。s=1 は通過辺を使った状態。
    // 少数派ペナルティは通過辺ごとに積むと、京葉線快速のように通過辺が多い種別が
    // 不利になり、快速+各停の継ぎ接ぎ(存在しない停車)になるため、最初の通過辺で
    // 一度だけ数え、2つ目以降は1/4に抑える。
    const dp = Array.from({ length: n + 1 }, () => [[Infinity, Infinity, Infinity], [Infinity, Infinity, Infinity]]);
    dp[0][0] = [0, 0, 0];
    const src = Array.from({ length: n + 1 }, () => [null, null]);
    const pre = Array.from({ length: n + 1 }, () => [null, null]); // [前の駅index, 前の状態]
    const gapOf = (a, b) => {
      if (!idx) return b - a - 1;
      const ia = idx.get(norm(stations[a])), ib = idx.get(norm(stations[b]));
      return ia == null || ib == null ? b - a - 1 : Math.abs(ib - ia) - 1;
    };
    for (let a = 0; a < n; a++) for (let s = 0; s < 2; s++) {
      if (!isFinite(dp[a][s][2])) continue;
      for (let b = a + 1; b <= n; b++) {
        const pt = pairTime(seg.line, stations[a], stations[b]);
        const ns = s || gapOf(a, b) > 0 ? 1 : 0;
        let cand = null;
        if (pt != null) {
          const pen = skipPenalty(stations[a], stations[b], pt.count) * (s ? 0.25 : 1);
          cand = [dp[a][s][0], dp[a][s][1] + pt.mins + pen, dp[a][s][2] + pt.mins, 'train-timetable'];
        } else if (b === a + 1) { const e = edgeEstimate(seg.line, stations[a], stations[b]); cand = [dp[a][s][0] + 1, dp[a][s][1] + e.mins, dp[a][s][2] + e.mins, e.source]; }
        if (cand && (cand[0] < dp[b][ns][0] || (cand[0] === dp[b][ns][0] && cand[1] < dp[b][ns][1]))) {
          dp[b][ns] = cand.slice(0, 3); src[b][ns] = cand[3]; pre[b][ns] = [a, s];
        }
      }
    }
    const fin = [0, 1].sort((x, y) => dp[n][x][0] - dp[n][y][0] || dp[n][x][1] - dp[n][y][1])[0];
    const best = dp[n][fin];
    let stops = null;
    if (isFinite(best[2])) {
      const path = []; let k = n, s = fin;
      for (;;) { path.push(stations[k]); if (k === 0) break; const p = pre[k][s]; if (!p) break; [k, s] = p; }
      stops = path.reverse();
    }
    let out = { mins: isFinite(best[2]) && best[0] === 0 ? Math.max(1, best[2] - 0.25 * Math.max(0, (stops?.length || 1) - 1)) : best[2], source: best[0] === 0 ? 'train-timetable' : (src[n][fin] || 'stops'), fallbackEdges: best[0], edges: n,
      stops, skipped: stops ? stations.length - stops.length : 0, type: null };
    // 列車時刻表の実測が無い区間は、駅時刻表マッチング(急行パターン込み)を試す
    if (out.fallbackEdges > 0) {
      const em = endpointMatch(seg.line, stations);
      if (em) out = { ...em, fallbackEdges: 0, edges: n, stops: stations, skipped: 0, type: null };
    }
    if (!isFinite(out.mins)) out = { mins: n * minPerStop(seg.line), source: 'stops', fallbackEdges: n, edges: n, stops: stations, skipped: 0, type: null };
    cache.set(key, out);
    return out;
  }
  // 経路全体: 乗車時間 + 乗換え待ち + 徒歩連絡。
  // 徒歩時間は Valhalla 事前計算(walking.json)の実測を使い、無ければ約4分と推定する。
  // wheelchair=true のときは速度を落とした推定時間(wcMins)を使う。
  function routeMinutes(r, wait = 5, { wheelchair = false } = {}) {
    let mins = 0; const sources = [];
    const walkMins = w => wheelchair ? (w.wcMins ?? (w.mins != null ? w.mins * 1.6 : 7)) : (w.mins ?? 4);
    const waitAt = i => typeof wait === 'function' ? wait(r, i) : wait; // 直通区間は待ち0等を呼び側で指定できる
    r.segs.forEach((sg, i) => {
      const s = segMinutes(sg); mins += s.mins; sources.push(s.source);
      if (sg.walkBefore) { mins += walkMins(sg.walkBefore); if (i) mins += waitAt(i); }
      else if (i) mins += waitAt(i) + (norm(r.segs[i - 1].to) !== norm(sg.from) ? (wheelchair ? 7 : 4) : 0);
    });
    if (r.walkAfter) mins += walkMins(r.walkAfter);
    return { mins: Math.round(mins), sources };
  }
  return { segMinutes, routeMinutes };
}
