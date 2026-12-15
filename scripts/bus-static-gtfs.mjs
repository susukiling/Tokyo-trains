// 静的GTFS（routes/trips/stops/stop_times）を取得・解析して
// route_id→系統名、trip_id→行先、stop_id→バス停名 の対応表を作る。
// 依存なし（ZIPはcentral directory解析＋zlib inflate、CSVは自前パース）。
//
// 結果はキャッシュファイル（既定 /tmp/bus-static-cache.json、TTL 12時間）に保存し、
// 1分ごとの実行では再取得しない。ワークフローのループ再起動時に1回だけ取り直す。
// 取得失敗時は古いキャッシュがあればそれを使い、無ければ対応表なしで続行する。

import { readFile, writeFile, rename } from 'node:fs/promises';
import { inflateRawSync } from 'node:zlib';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const STATIC_CACHE_PATH = process.env.BUS_STATIC_CACHE || join(tmpdir(), 'bus-static-cache.json');
const TTL_MS = 12 * 60 * 60 * 1000;
// stop_times.txt がこれより大きい事業者（都営85MB等）は終点情報の抽出を諦める
// （行先は trips.txt の trip_headsign で代替できる）
const STOP_TIMES_MAX_BYTES = 30 * 1024 * 1024;

// 全角英数字→半角（「浦安０３」→「浦安03」）
export const normalizeName = s => String(s || '')
  .replace(/[０-９Ａ-Ｚａ-ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
  .trim();

// ---------- ZIP ----------
export function unzipEntries(buf) {
  // End of central directory を末尾から探す
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 22 - 65536); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('zip: EOCD not found');
  const count = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let n = 0; n < count; n++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) throw new Error('zip: bad central directory');
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    entries.set(name.split('/').pop(), { method, compSize, localOffset, size: buf.readUInt32LE(pos + 24) });
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return {
    names: [...entries.keys()],
    size: name => entries.get(name)?.size ?? null,
    read(name) {
      const e = entries.get(name);
      if (!e) return null;
      if (buf.readUInt32LE(e.localOffset) !== 0x04034b50) throw new Error('zip: bad local header');
      const nameLen = buf.readUInt16LE(e.localOffset + 26);
      const extraLen = buf.readUInt16LE(e.localOffset + 28);
      const start = e.localOffset + 30 + nameLen + extraLen;
      const comp = buf.subarray(start, start + e.compSize);
      if (e.method === 0) return Buffer.from(comp);
      if (e.method === 8) return inflateRawSync(comp);
      throw new Error(`zip: unsupported method ${e.method}`);
    },
  };
}

// ---------- CSV ----------
// ヘッダ行をキーにしたオブジェクト配列。クォート・改行入りフィールド対応。
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', inQuotes = false;
  const src = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.length > 1 || row[0] !== '') rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  if (!rows.length) return [];
  const header = rows[0].map(h => h.trim());
  return rows.slice(1).map(r => Object.fromEntries(header.map((h, i) => [h, (r[i] ?? '').trim()])));
}

// ---------- 静的GTFS → 対応表 ----------
// 返り値: { routes:{routeId:name}, trips:{tripId:[routeId,headsign]},
//           stops:{stopId:name}, tripDest:{tripId:終点バス停名} }
export function parseStaticGtfs(buf) {
  const zip = unzipEntries(buf);
  const readCsv = name => {
    const data = zip.read(name);
    return data ? parseCsv(data.toString('utf8')) : [];
  };
  const routes = {};
  for (const r of readCsv('routes.txt')) {
    const name = normalizeName(r.route_short_name || r.route_long_name);
    if (r.route_id && name) routes[r.route_id] = name;
  }
  const trips = {};
  for (const t of readCsv('trips.txt')) {
    if (t.trip_id) trips[t.trip_id] = [t.route_id || '', normalizeName(t.trip_headsign)];
  }
  const stops = {};
  for (const s of readCsv('stops.txt')) {
    if (s.stop_id && s.stop_name) stops[s.stop_id] = normalizeName(s.stop_name);
  }
  // stop_times から各便の終点（最大stop_sequenceのバス停名）と
  // stop_headsign（行先表示）を拾う。大きすぎる場合はスキップ。
  // さらに小さいフィードでは便ごとの停留所リスト（seq, バス停名, 定刻）も保持し、
  // RTが遅延しか出さない事業者（群馬系）で次の停留所・到着予測を計算できるようにする。
  const tripDest = {};
  const tripStops = {};
  const stSize = zip.size('stop_times.txt');
  if (stSize !== null && stSize <= STOP_TIMES_MAX_BYTES) {
    const keepStops = stSize <= 16 * 1024 * 1024;
    const best = new Map();
    for (const st of readCsv('stop_times.txt')) {
      if (!st.trip_id) continue;
      const seq = Number(st.stop_sequence) || 0;
      const cur = best.get(st.trip_id);
      if (!cur || seq >= cur.seq) {
        best.set(st.trip_id, { seq, stopId: st.stop_id, headsign: normalizeName(st.stop_headsign) });
      } else if (!cur.headsign && st.stop_headsign) {
        cur.headsign = normalizeName(st.stop_headsign);
      }
      if (keepStops && stops[st.stop_id]) {
        (tripStops[st.trip_id] ||= []).push([seq, stops[st.stop_id],
          (st.arrival_time || st.departure_time || '').slice(0, 5)]);
      }
    }
    for (const list of Object.values(tripStops)) list.sort((a, b) => a[0] - b[0]);
    for (const [tripId, v] of best) {
      const dest = stops[v.stopId] || v.headsign;
      if (dest) tripDest[tripId] = dest;
      // trips.txt に行先が無ければ stop_headsign で補う
      if (trips[tripId] && !trips[tripId][1] && v.headsign) trips[tripId][1] = v.headsign;
    }
  }
  return { routes, trips, stops, tripDest, tripStops };
}

// ---------- キャッシュ ----------
export async function loadStaticCache() {
  try {
    const data = JSON.parse(await readFile(STATIC_CACHE_PATH, 'utf8'));
    if (data && typeof data === 'object' && data.operators) return data;
  } catch { /* 無ければ空 */ }
  return { operators: {}, probes: {} };
}

export async function saveStaticCache(cache) {
  try {
    await writeFile(`${STATIC_CACHE_PATH}.tmp`, JSON.stringify(cache));
    await rename(`${STATIC_CACHE_PATH}.tmp`, STATIC_CACHE_PATH);
  } catch { /* キャッシュ保存失敗は致命的でない */ }
}

export const cacheFresh = entry => !!entry && (Date.now() - (entry.fetchedAt || 0) < TTL_MS);
