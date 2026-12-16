// ルート検索: 駅の並び(data/network.json)から、乗換え回数と駅数が少ない経路を探す。時刻表は使わないので所要時間は出さない。
// 同じ駅名の駅は乗換え可能とみなす(会社をまたぐ乗換えもこの近似)。
export const norm = s => String(s || '').replace(/[〈(（].*?[〉)）]/g, '').replace(/ヶ/g, 'ケ').replace(/駅$/, '').trim();
const TRANSFER = 6;   // 乗換え1回を、駅6つ分の重さとして扱う
const distKm = (a, b) => { const R = 6371, p = Math.PI / 180, h = Math.sin((b[0]-a[0])*p/2)**2 + Math.cos(a[0]*p)*Math.cos(b[0]*p)*Math.sin((b[1]-a[1])*p/2)**2; return 2*R*Math.asin(Math.sqrt(h)); };

// ODPTの京葉線 stationOrder は支線の西船橋を本線(市川塩浜〜二俣新町〜南船橋)に挟み込んだ
// 一本の並びで来るため、そのままだと「二俣新町→西船橋」という存在しない区間が生まれる。
// 実際は 本線: 市川塩浜-二俣新町-南船橋 / 支線: 市川塩浜-西船橋 / 武蔵野線直通: 西船橋-南船橋-(二俣新町は通過)-海浜幕張止まり(蘇我方面は京葉線)。
// 線形の駅順で表すため、本線から西船橋を外し、支線を別路線として足し、武蔵野線を直通区間まで延ばす。
// データ生成(scripts/build-network.mjs)でも同じ補正をし、古いデータでも表示側で直るよう両方で適用する(冪等)。
export function fixBranchLines(linesIn) {
  const lines = { ...linesIn };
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
  return lines;
}

export function indexNet(net) {
  const st = new Map(), names = new Map(), lines = {};
  for (const [line, l0] of Object.entries(fixBranchLines(net.lines))) {
    const list = (net.loops || []).includes(line) && l0.length > 1 && l0[0] === l0.at(-1) ? l0.slice(0, -1) : l0; lines[line] = list;
    list.forEach((raw, i) => { const k = norm(raw); if (!k) return; (st.get(k) || st.set(k, []).get(k)).push({ line, i, raw }); if (!names.has(k)) names.set(k, k); });
  }
  const coords = new Map(Object.entries(net.coords || {}).map(([k, v]) => [norm(k), v]));
  const rawCoords = new Map(Object.entries(net.coords || {}));
  return { net, lines, st, coords, rawCoords, names: [...names.keys()].sort((a, b) => a.localeCompare(b, 'ja')) };
}

export function search(ix, fromRaw, toRaw, { avoid = new Set(), penalty = {}, transfer = TRANSFER } = {}) {
  const from = norm(fromRaw), to = norm(toRaw);
  if (!ix.st.has(from) || !ix.st.has(to) || from === to) return null;
  const loops = new Set(ix.net.loops || []);
  const key = (k, line) => `${k}|${line}`;
  const dist = new Map(), prev = new Map(), open = [];
  const push = (k, line, d, p) => { const id = key(k, line); if (d < (dist.get(id) ?? Infinity)) { dist.set(id, d); prev.set(id, p); open.push([d, k, line]); } };
  for (const { line } of ix.st.get(from)) if (!avoid.has(line)) push(from, line, penalty[line] || 0, null);
  const seen = new Set();
  while (open.length) {
    let mi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[mi][0]) mi = i;
    const [d, k, line] = open.splice(mi, 1)[0], id = key(k, line);
    if (seen.has(id)) continue; seen.add(id);
    if (k === to) return build(ix, prev, id);
    const list = ix.lines[line], here = ix.st.get(k).find(x => x.line === line); if (!here) continue;
    for (const dir of [-1, 1]) {
      let j = here.i + dir; if (loops.has(line)) j = (j + list.length) % list.length; else if (j < 0 || j >= list.length) continue;
      const nk = norm(list[j]); if (nk) push(nk, line, d + 1, id);
    }
    for (const o of ix.st.get(k)) { if (o.line === line || avoid.has(o.line)) continue;
      // 京葉線本線⇔支線の乗換えは出さない(蘇我方面からは南船橋で武蔵野線へ乗換えるのが正しい形で、
      // 東京方面からは支線直通がある。候補生成で武蔵野線を避けた代替として市川塩浜・新浦安等での
      // 本線⇔支線乗換えが浮上するのを防ぐ)。
      // ただし二俣新町発着は市川塩浜乗換えが正しい経路なので許可する。
      if (from !== '二俣新町' && to !== '二俣新町' && (o.line === 'jr-keiyo' || o.line === 'jr-keiyo-nishifuna')) {
        // 同駅で他路線を経由した乗換え連鎖(京葉線→有楽町線→支線等)でも同じ扱いにする
        const other = o.line === 'jr-keiyo' ? 'jr-keiyo-nishifuna' : 'jr-keiyo';
        let bad = line === other;
        for (let p = prev.get(id); !bad && p; p = prev.get(p)) { const [pk, pl] = p.split('|'); if (pk !== k) break; if (pl === other) bad = true; }
        if (bad) continue;
      }
      const ca = ix.rawCoords?.get(here.raw), cb = ix.rawCoords?.get(o.raw); if (ca && cb && distKm(ca, cb) > 2) continue; push(k, o.line, d + transfer + (penalty[o.line] || 0), id); }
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
  return { segs: out, stops: out.reduce((a, s) => a + s.stops, 0), transfers: Math.max(0, out.length - 1) };
}
