// 近い駅同士の徒歩連絡(徒歩時間・距離)を Valhalla 公開サーバー
// (valhalla1.openstreetmap.de、キー・アカウント・カード不要、pedestrian costing)で
// 事前計算して data/walking.json を作る。経路検索の候補に徒歩連絡を入れ、
// 「徒歩が少ない」モードを実際の徒歩距離で選べるようにするためのデータ。
//
// - コミュニティ運営の公開サーバーなので節度を持って使う: 週1回実行、
//   最大600ペア、リクエスト間隔は約1.1秒(直列)、User-Agent明示。
// - 取得失敗時はエラーで全体を止めず、既存の data/walking.json を保持する
//   (アプリ側は推定にフォールバック)。保証のないサービスである点に留意。
// - 車椅子向けは pedestrian costing の type:'wheelchair' で実計算を試み、
//   取れなければ距離÷0.8m/s の推定値に落とす。バリアフリーの保証ではない。
import { writeFile, readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { norm, WALK_TRANSFERS } from '../js/route.js';

const OUT = new URL('../data/walking.json', import.meta.url);
const MAX_PAIRS = Math.max(1, +(process.env.WALKING_MAX_PAIRS || 600));
const MAX_STRAIGHT_KM = 1.0;   // 直線距離でこの範囲の駅ペアだけ候補にする
const MAX_WALK_M = 1600;       // 実際の徒歩距離がこれを超えるペアは採用しない
// network.json の座標は ODPT の取得上限で JR・京成など一部駅が欠ける。
// 既知の徒歩連絡の駅だけ、公知の駅座標で補う(徒歩ルートの起点として十分な精度)。
const STATIC_COORDS = {
  '北朝霞': [35.81545, 139.58719],
  '新秋津': [35.77787, 139.49339],
  '南越谷': [35.87611, 139.79047],
  '幕張本郷': [35.67278, 140.04222],
  '京成幕張本郷': [35.672639, 140.042083],
  '津田沼': [35.69111, 140.02056],
  '新津田沼': [35.690222, 140.02361],
  '京成上野': [35.7119, 139.7758],
  '京成船橋': [35.7014, 139.9853],
  '千葉': [35.6131, 140.1133],
  '京成千葉': [35.6119, 140.1119],
  '勝田台': [35.7286, 140.1233],
  '東葉勝田台': [35.7297, 140.1236],
  '京成八幡': [35.7239, 139.9225],
  '川崎': [35.5313, 139.6969],
  '京成関屋': [35.7445, 139.8118],
};
const havKm = (a, b) => { const R = 6371, p = Math.PI / 180, h = Math.sin((b[0] - a[0]) * p / 2) ** 2 + Math.cos(a[0] * p) * Math.cos(b[0] * p) * Math.sin((b[1] - a[1]) * p / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
const pairKey = (a, b) => [a, b].sort().join('|');

// 計算対象ペアの選定: 既存の徒歩連絡3組を必ず先頭に、次に直線1km以内で
// 路線を共有せず隣り合ってもいない駅ペアを近い順に上限まで。
export function selectPairs(net, maxPairs = MAX_PAIRS) {
  const coords = new Map();
  for (const [k, v] of Object.entries(net.coords || {})) if (!coords.has(norm(k))) coords.set(norm(k), v);
  for (const [k, v] of Object.entries(STATIC_COORDS)) if (!coords.has(k)) coords.set(k, v);
  const stLines = new Map(), adjacent = new Set();
  for (const [line, list] of Object.entries(net.lines || {})) {
    list.forEach((s, i) => {
      const k = norm(s);
      if (!stLines.has(k)) stLines.set(k, new Set());
      stLines.get(k).add(line);
      if (i) adjacent.add(pairKey(norm(list[i - 1]), k));
    });
  }
  const pairs = [], seen = new Set();
  const add = (a, b, mandatory) => {
    const k = pairKey(a, b);
    if (seen.has(k) || !coords.has(a) || !coords.has(b) || !stLines.has(a) || !stLines.has(b)) return false;
    seen.add(k); pairs.push({ a, b, ca: coords.get(a), cb: coords.get(b), mandatory: !!mandatory });
    return true;
  };
  for (const [a, b] of WALK_TRANSFERS) add(norm(a), norm(b), true);
  const names = [...coords.keys()].filter(n => stLines.has(n));
  const cand = [];
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const a = names[i], b = names[j], d = havKm(coords.get(a), coords.get(b));
    if (d > MAX_STRAIGHT_KM) continue;
    // 同じ路線が通る駅同士でも、互いにその路線以外の路線を持てば徒歩連絡が近道になる
    // (東京⇔有楽町の京葉線乗り換えなど)。共有路線しか無い組だけ除外する。
    const shared = [...stLines.get(a)].filter(l => stLines.get(b).has(l));
    if (shared.length && (stLines.get(a).size <= shared.length || stLines.get(b).size <= shared.length)) continue;
    if (!shared.length && adjacent.has(pairKey(a, b))) continue;
    cand.push([d, a, b]);
  }
  cand.sort((x, y) => x[0] - y[0]);
  for (const [, a, b] of cand) { if (pairs.length >= maxPairs) break; add(a, b, false); }
  return { pairs, candidateCount: cand.length };
}

async function loadNetwork() {
  const file = process.env.NETWORK_FILE || new URL('../data/network.json', import.meta.url);
  try { return JSON.parse(await readFile(file, 'utf8')); } catch { /* fall through */ }
  const url = process.env.NETWORK_URL || 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/network.json';
  const r = await fetch(url);
  if (!r.ok) throw new Error(`network.json fetch -> HTTP ${r.status}`);
  return r.json();
}

const sleep = ms => new Promise(res => setTimeout(res, ms));
const UA = 'Tokyo-trains-walking-precompute/1.0 (+https://susukiling.github.io/Tokyo-trains/)';

// Valhalla /route 1回分。戻り値 {mins, meters} or null
async function fetchRoute(pair, base, wheelchair) {
  const body = {
    locations: [{ lat: pair.ca[0], lon: pair.ca[1] }, { lat: pair.cb[0], lon: pair.cb[1] }],
    costing: 'pedestrian', units: 'kilometers',
    directions_options: { units: 'kilometers' },
  };
  if (wheelchair) body.costing_options = { pedestrian: { type: 'wheelchair' } };
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const r = await fetch(`${base}/route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'User-Agent': UA },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(20000),
      });
      if (r.status === 429 || r.status >= 500) { await sleep(3000 * (attempt + 1)); continue; }
      if (!r.ok) return null;
      const j = await r.json().catch(() => null);
      const sum = j?.trip?.summary;
      const meters = Math.round((sum?.length || 0) * 1000);
      if (!(meters > 0) || meters > MAX_WALK_M || !(sum?.time > 0)) return null;
      return { mins: Math.max(1, Math.round(sum.time / 60)), meters };
    } catch { await sleep(2000 * (attempt + 1)); }
  }
  return null;
}

// 1ペア分。戻り値 [分, メートル, 車椅子分] or null
export async function fetchWalk(pair, base = 'https://valhalla1.openstreetmap.de', gapMs = 1100) {
  const foot = await fetchRoute(pair, base, false);
  if (!foot) return null;
  await sleep(gapMs);
  const wc = await fetchRoute(pair, base, true);
  const wcMins = wc ? Math.max(foot.mins, wc.mins) : Math.max(foot.mins, Math.round(foot.meters / 48)); // 推定: 0.8m/s
  return [foot.mins, foot.meters, wcMins];
}

async function main() {
  const net = await loadNetwork().catch(e => { console.warn('walking: network load failed:', e.message); return null; });
  if (!net) {
    if (existsSync(OUT)) { console.log('walking: keeping existing data/walking.json'); return; }
    await writeFile(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), source: 'none', pairs: {} }));
    return;
  }
  const { pairs, candidateCount } = selectPairs(net);
  console.log(`walking: ${pairs.length} pairs to compute (candidates ${candidateCount}, cap ${MAX_PAIRS}, mandatory ${pairs.filter(p => p.mandatory).length})`);
  const base = process.env.VALHALLA_API_BASE || 'https://valhalla1.openstreetmap.de';
  const gapMs = Math.max(0, +(process.env.WALKING_GAP_MS ?? 1100));
  // 既存ペアは再計算しない(駅座標はほぼ変わらない)。毎回455ペア×2リクエストを
  // 1.1秒間隔で直列計算すると最低でも約17分かかっていた。新規ペアだけ計算する。
  // 全再計算したいときは WALKING_REFRESH=1。
  let prev = {}, prevFailed = {}, prevAt = 0;
  if (process.env.WALKING_REFRESH !== '1') {
    try { const j = JSON.parse(await readFile(OUT, 'utf8')); prev = j.pairs || {}; prevFailed = j.failed || {}; prevAt = Date.parse(j.updatedAt || '') || 0; } catch {}
  }
  // 失敗ペア(遠すぎる等)は28日間再試行しない。毎週同じ5ペアで約10秒+リクエストを無駄にしないため。
  const failedFresh = Date.now() - prevAt < 28 * 86400e3;
  const out = {}; let requests = 0, failed = 0, reused = 0;
  for (const p of pairs) {           // 公開サーバーへの配慮で直列・間隔あり
    const k = pairKey(p.a, p.b);
    if (prev[k]) { out[k] = prev[k]; reused++; continue; }
    if (failedFresh && prevFailed[k]) { failed++; continue; }
    requests++;
    const v = await fetchWalk(p, base, gapMs).catch(() => null);
    if (v) out[k] = v; else failed++;
    await sleep(gapMs);
  }
  console.log(`walking: reused ${reused} existing pairs, computed ${requests}`);
  for (const p of pairs) if (p.mandatory && !out[pairKey(p.a, p.b)]) console.warn(`walking: mandatory pair failed: ${p.a} <-> ${p.b}`);
  console.log(`walking: pairs tried ${requests}, ok ${Object.keys(out).length}, failed/too-far ${failed}`);
  if (!Object.keys(out).length && existsSync(OUT)) { console.warn('walking: no results; keeping existing data/walking.json'); return; }
  const failedMap = {};
  for (const p of pairs) { const k = pairKey(p.a, p.b); if (!out[k]) failedMap[k] = 1; }
  await writeFile(OUT, JSON.stringify({
    updatedAt: new Date().toISOString(), source: 'valhalla-pedestrian',
    attribution: '© OpenStreetMap contributors', pairs: out, failed: failedMap,
  }));
  console.log('walking: wrote data/walking.json');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => { console.error('walking: failed:', e.message); process.exit(1); });
}
