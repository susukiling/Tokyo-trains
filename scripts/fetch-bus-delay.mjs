// 関東圏バスのリアルタイム遅延・位置（GTFS-RT）をODPTから取得して bus-delay.json を作る。
// 電車版の遅延ボード（scripts/fetch-delay.mjs）のバス版。依存なし（protobufは自前デコード）。
//
// 使い方:
//   node scripts/fetch-bus-delay.mjs
//     キー不要（api-public）のフィードだけ取得する。
//   ODPT_TOKEN=... ODPT_CHALLENGE_TOKEN=... node scripts/fetch-bus-delay.mjs
//     標準／チャレンジAPIのフィードも取得する（GitHub ActionsのSecretsから渡す）。
//   BUS_DELAY_OUT=/path/to/bus-delay.json で出力先を変更できる。
//   BUS_OPERATORS=GunmaBus,SeibuBus で事業者を絞れる。
//
// トークンは環境変数のみ。コード・出力JSON・ログに書かない。
// 全フィードで取得できなかった場合は既存の bus-delay.json を壊さずエラー終了する。
// 429を受けた提供元（public/standard/challenge）はこの実行では以降叩かない。

import { writeFile, rename } from 'node:fs/promises';
import { REALTIME_OPERATORS } from './bus-realtime-feeds.mjs';
import { parseStaticGtfs, loadStaticCache, saveStaticCache, cacheFresh } from './bus-static-gtfs.mjs';

const SOURCES = {
  public: { base: process.env.ODPT_PUBLIC_API_BASE || 'https://api-public.odpt.org/api/v4/', key: null },
  standard: { base: process.env.ODPT_API_BASE || 'https://api.odpt.org/api/v4/', key: process.env.ODPT_TOKEN || null },
  challenge: { base: process.env.ODPT_CHALLENGE_API_BASE || 'https://api-challenge.odpt.org/api/v4/', key: process.env.ODPT_CHALLENGE_TOKEN || null },
};
const OUT = process.env.BUS_DELAY_OUT || 'bus-delay.json';
const only = (process.env.BUS_OPERATORS || '').split(',').map(s => s.trim()).filter(Boolean);
const targets = only.length ? REALTIME_OPERATORS.filter(o => only.includes(o.id)) : REALTIME_OPERATORS;

// ---------- protobuf 最小デコーダ ----------
// 返り値: Map<fieldNumber, Array<{wire, varint?, bytes?, float?}>>
export function decodeFields(buf) {
  const fields = new Map();
  let pos = 0;
  const readVarint = () => {
    let result = 0n, shift = 0n;
    for (;;) {
      if (pos >= buf.length) throw new Error('protobuf: truncated varint');
      const b = buf[pos++];
      result |= BigInt(b & 0x7f) << shift;
      if (!(b & 0x80)) break;
      shift += 7n;
      if (shift > 70n) throw new Error('protobuf: varint too long');
    }
    return result;
  };
  while (pos < buf.length) {
    const tag = readVarint();
    const field = Number(tag >> 3n), wire = Number(tag & 7n);
    if (!field) throw new Error('protobuf: field 0');
    let value;
    if (wire === 0) value = { wire, varint: readVarint() };
    else if (wire === 2) {
      const len = Number(readVarint());
      if (pos + len > buf.length) throw new Error('protobuf: truncated bytes');
      value = { wire, bytes: buf.subarray(pos, pos + len) };
      pos += len;
    } else if (wire === 5) {
      if (pos + 4 > buf.length) throw new Error('protobuf: truncated 32-bit');
      value = { wire, float: buf.readFloatLE(pos) };
      pos += 4;
    } else if (wire === 1) {
      if (pos + 8 > buf.length) throw new Error('protobuf: truncated 64-bit');
      value = { wire, double: buf.readDoubleLE(pos) };
      pos += 8;
    } else throw new Error(`protobuf: unsupported wire type ${wire}`);
    if (!fields.has(field)) fields.set(field, []);
    fields.get(field).push(value);
  }
  return fields;
}
const sub = (fields, n) => (fields.get(n) || []).filter(v => v.bytes).map(v => decodeFields(v.bytes));
const str = (fields, n) => {
  const v = (fields.get(n) || []).find(x => x.bytes);
  return v ? v.bytes.toString('utf8') : '';
};
const int32 = (fields, n) => {
  const v = (fields.get(n) || []).find(x => x.varint !== undefined);
  if (!v) return null;
  const x = Number(BigInt.asIntN(32, v.varint));
  return x;
};
const uint64 = (fields, n) => {
  const v = (fields.get(n) || []).find(x => x.varint !== undefined);
  return v ? Number(v.varint) : null;
};

// GTFS-RT FeedMessage を {trips, vehicles} に正規化する
// trips:    [{tripId, routeId, delaySec|null,
//             stopUpdates:[{seq, stopId, arrTime, depTime, delaySec}]}]
// vehicles: [{tripId, routeId, lat, lon, timestamp, stopId, currentSeq}]
export function parseFeed(buf) {
  const feed = decodeFields(buf);
  const trips = [], vehicles = [];
  for (const entity of sub(feed, 2)) {
    for (const tu of sub(entity, 3)) { // TripUpdate
      const trip = sub(tu, 1)[0];
      let delay = int32(tu, 5); // TripUpdate.delay
      if (delay === null) {
        // stop_time_update の arrival/departure delay の最大値で代用
        for (const stu of sub(tu, 2)) {
          for (const ev of [...sub(stu, 2), ...sub(stu, 3)]) {
            const d = int32(ev, 1);
            if (d !== null && (delay === null || d > delay)) delay = d;
          }
        }
      }
      const stopUpdates = sub(tu, 2).map(stu => {
        const arr = sub(stu, 2)[0], dep = sub(stu, 3)[0];
        return {
          seq: int32(stu, 1),
          stopId: str(stu, 4),
          arrTime: arr ? uint64(arr, 2) : null,
          depTime: dep ? uint64(dep, 2) : null,
          delaySec: (arr ? int32(arr, 1) : null) ?? (dep ? int32(dep, 1) : null),
        };
      }).sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
      trips.push({
        tripId: trip ? str(trip, 1) : '',
        routeId: trip ? str(trip, 5) : '',
        delaySec: delay,
        stopUpdates,
      });
    }
    for (const vp of sub(entity, 4)) { // VehiclePosition
      const trip = sub(vp, 1)[0];
      const position = sub(vp, 2)[0];
      const lat = position?.get(1)?.find(v => v.float !== undefined)?.float ?? null;
      const lon = position?.get(2)?.find(v => v.float !== undefined)?.float ?? null;
      vehicles.push({
        tripId: trip ? str(trip, 1) : '',
        routeId: trip ? str(trip, 5) : '',
        lat, lon,
        timestamp: uint64(vp, 5),
        stopId: str(vp, 7),
        currentSeq: int32(vp, 3),
      });
    }
  }
  return { trips, vehicles };
}

// ---------- 取得 ----------
const stoppedSources = new Set();
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function fetchFeed(sourceName, feedName) {
  const source = SOURCES[sourceName];
  if (!source) return { ok: false, error: `unknown source ${sourceName}` };
  if (sourceName !== 'public' && !source.key) return { ok: false, error: 'no token (env not set)' };
  if (stoppedSources.has(sourceName)) return { ok: false, error: 'skipped (rate-limited earlier)' };
  const url = `${source.base}gtfs/realtime/${encodeURIComponent(feedName)}` +
    (source.key ? `?acl:consumerKey=${encodeURIComponent(source.key)}` : '');
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (res.status === 429) {
        stoppedSources.add(sourceName);
        return { ok: false, error: 'HTTP 429 (rate limit) — この提供元への以降のリクエストを中止' };
      }
      if (!res.ok) return { ok: false, error: `HTTP ${res.status}` };
      const buf = Buffer.from(await res.arrayBuffer());
      if (!buf.length) return { ok: false, error: 'empty body' };
      return { ok: true, parsed: parseFeed(buf), bytes: buf.length };
    } catch (e) {
      if (attempt === 2) return { ok: false, error: String(e.name === 'TimeoutError' ? 'timeout (20000ms)' : e.message || e) };
      await sleep(1000 * (attempt + 1) ** 2);
    }
  }
}

// フィード1つを sources の順に試し、最初に成功したものを返す
async function fetchFirst(sources, feedName) {
  const attempts = [];
  for (const s of sources) {
    const r = await fetchFeed(s, feedName);
    attempts.push({ source: s, ...(r.ok ? { ok: true, bytes: r.bytes } : { ok: false, error: r.error }) });
    if (r.ok) return { ...r, source: s, attempts };
  }
  return { ok: false, attempts };
}

// ---------- 静的GTFS（系統名・行先・バス停名の対応表） ----------
// キャッシュが新しければそれを使い、古ければ取得し直す（12時間TTL）。
// 取得失敗時は古いキャッシュにフォールバックし、無ければ対応表なしで続行。
async function loadStaticFor(op, cache) {
  const cached = cache.operators[op.id];
  if (cacheFresh(cached)) return { data: cached.data, diag: { cached: true, ...cached.counts } };
  const candidates = op.staticGtfs?.length ? op.staticGtfs
    : op.sources.map(s => ({ source: s, path: `files/odpt/${op.id}/AllLines.zip?date=current` }));
  const attempts = [];
  for (const cand of candidates) {
    const source = SOURCES[cand.source];
    if (!source || (cand.source !== 'public' && !source.key)) {
      attempts.push({ source: cand.source, path: cand.path, ok: false, error: 'no token (env not set)' });
      continue;
    }
    if (stoppedSources.has(cand.source)) {
      attempts.push({ source: cand.source, path: cand.path, ok: false, error: 'skipped (rate-limited earlier)' });
      continue;
    }
    const sep = cand.path.includes('?') ? '&' : '?';
    const url = source.base + cand.path + (source.key ? `${sep}acl:consumerKey=${encodeURIComponent(source.key)}` : '');
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (res.status === 429) {
        stoppedSources.add(cand.source);
        attempts.push({ source: cand.source, path: cand.path, ok: false, error: 'HTTP 429 (rate limit)' });
        continue;
      }
      if (!res.ok) {
        attempts.push({ source: cand.source, path: cand.path, ok: false, error: `HTTP ${res.status}` });
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const data = parseStaticGtfs(buf);
      const counts = {
        routes: Object.keys(data.routes).length,
        trips: Object.keys(data.trips).length,
        stops: Object.keys(data.stops).length,
      };
      if (!counts.routes && !counts.trips) {
        attempts.push({ source: cand.source, path: cand.path, ok: false, error: 'routes/trips が空' });
        continue;
      }
      cache.operators[op.id] = { fetchedAt: Date.now(), counts, data };
      attempts.push({ source: cand.source, path: cand.path, ok: true, bytes: buf.length });
      return { data, diag: { cached: false, attempts, ...counts } };
    } catch (e) {
      attempts.push({ source: cand.source, path: cand.path, ok: false, error: String(e.message || e) });
    }
  }
  if (cached?.data) return { data: cached.data, diag: { cached: true, stale: true, attempts, ...cached.counts } };
  return { data: null, diag: { cached: false, attempts } };
}

// 本八幡北口（京成バス千葉ウエスト市川営業所）の odpt:Bus JSON 探査。
// 12時間に1回だけ叩き、結果を diagnostics に残す。トークンが無い環境では何もしない。
async function probeKeiseiOdptBus(cache) {
  const prev = cache.probes?.keiseiOdptBus;
  if (prev && Date.now() - prev.fetchedAt < 12 * 60 * 60 * 1000) return prev.diag;
  const operatorIds = ['KeiseiBus', 'KeiseiBusChibaWest', 'KeiseiTransitBus'];
  const results = [];
  let attempted = false;
  for (const sourceName of ['standard', 'challenge']) {
    const source = SOURCES[sourceName];
    if (!source.key || stoppedSources.has(sourceName)) continue;
    for (const oid of operatorIds) {
      attempted = true;
      const url = `${source.base}odpt:Bus?odpt:operator=${encodeURIComponent(`odpt.Operator:${oid}`)}` +
        `&acl:consumerKey=${encodeURIComponent(source.key)}`;
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
        if (res.status === 429) {
          stoppedSources.add(sourceName);
          results.push({ source: sourceName, operator: oid, ok: false, error: 'HTTP 429 (rate limit)' });
          break;
        }
        if (!res.ok) {
          results.push({ source: sourceName, operator: oid, ok: false, error: `HTTP ${res.status}` });
          continue;
        }
        const body = await res.json().catch(() => null);
        results.push({
          source: sourceName, operator: oid, ok: true,
          entities: Array.isArray(body) ? body.length : null,
          sampleKeys: Array.isArray(body) && body[0] ? Object.keys(body[0]).slice(0, 12) : [],
        });
      } catch (e) {
        results.push({ source: sourceName, operator: oid, ok: false, error: String(e.message || e) });
      }
    }
  }
  if (!attempted) return null;
  const diag = { id: 'KeiseiOdptBusProbe', name: '京成バス odpt:Bus JSON探査（本八幡北口）', results };
  cache.probes = cache.probes || {};
  cache.probes.keiseiOdptBus = { fetchedAt: Date.now(), diag };
  return diag;
}

const round1 = x => Math.round(x * 10) / 10;

async function buildOperator(op, cache) {
  const diag = { id: op.id, name: op.name, verifiedFeed: !!op.verified };
  const noFeed = { ok: false, attempts: [{ source: '-', ok: false, error: 'フィードなし（位置のみ提供）' }] };
  const [tripRes, vehicleRes] = await Promise.all([
    op.tripFeed ? fetchFirst(op.sources, op.tripFeed) : Promise.resolve(noFeed),
    op.vehicleFeed ? fetchFirst(op.sources, op.vehicleFeed) : Promise.resolve(noFeed),
  ]);
  diag.tripFeed = { feed: op.tripFeed, attempts: tripRes.attempts, entities: tripRes.ok ? tripRes.parsed.trips.length : 0 };
  diag.vehicleFeed = { feed: op.vehicleFeed, attempts: vehicleRes.attempts, entities: vehicleRes.ok ? vehicleRes.parsed.vehicles.length : 0 };
  if (!tripRes.ok && !vehicleRes.ok) return { diag, operator: null };

  const trips = tripRes.ok ? tripRes.parsed.trips : [];
  const vehicles = vehicleRes.ok ? vehicleRes.parsed.vehicles : [];

  // 静的GTFS対応表（系統名・行先・バス停名）。取れなければ従来表示にフォールバック。
  const staticRes = await loadStaticFor(op, cache);
  diag.staticGtfs = staticRes.diag;
  const st = staticRes.data;
  const routeNameOf = routeId => (st && routeId && st.routes[routeId]) || null;
  const tripInfoOf = tripId => (st && tripId && st.trips[tripId]) || null; // [routeId, headsign]

  // 古い便が残ったフィードでは数百〜千分級の遅延が出る（2026-12-15 横浜市営で810.6分を実測）。
  // 実運行としてあり得ない値は最大・平均・系統集計・車両表示から外し、件数だけ診断に残す。
  const MAX_PLAUSIBLE_DELAY_SEC = 3 * 60 * 60;
  const plausibleDelay = d => d !== null && d >= -30 * 60 && d <= MAX_PLAUSIBLE_DELAY_SEC;
  diag.excludedDelayOutliers = trips.filter(t => t.delaySec !== null && !plausibleDelay(t.delaySec)).length;
  const delayByTrip = new Map(trips.filter(t => t.tripId && plausibleDelay(t.delaySec)).map(t => [t.tripId, t.delaySec]));
  const tripUpdateByTrip = new Map(trips.filter(t => t.tripId).map(t => [t.tripId, t]));
  const delays = trips.map(t => t.delaySec).filter(plausibleDelay);
  const delayed5 = delays.filter(d => d >= 300).length;
  const delayed10 = delays.filter(d => d >= 600).length;

  // 系統（route_id）ごとの集計
  // route_id が無いフィード（群馬系など）は trip_id 内の「系統XXX」を系統名として使う。
  // route_id が数字IDの事業者（京成など）は静的GTFSの系統名を routeName に入れる。
  const routeLabel = x => x.routeId || tripInfoOf(x.tripId)?.[0] ||
    (String(x.tripId || '').match(/系統[^\s_]+/)?.[0] ?? '');
  const displayRouteName = x => routeNameOf(routeLabel(x)) ||
    (String(x.tripId || '').match(/系統[^\s_]+/)?.[0] ?? null);
  const routeMap = new Map();
  const routeOf = routeId => {
    const key = routeId || '(系統不明)';
    if (!routeMap.has(key)) routeMap.set(key, { routeId: key, maxDelaySec: null, delayed5: 0, trips: 0, vehicles: 0 });
    return routeMap.get(key);
  };
  for (const t of trips) {
    const r = routeOf(routeLabel(t));
    r.trips++;
    if (plausibleDelay(t.delaySec)) {
      if (r.maxDelaySec === null || t.delaySec > r.maxDelaySec) r.maxDelaySec = t.delaySec;
      if (t.delaySec >= 300) r.delayed5++;
    }
  }
  for (const v of vehicles) routeOf(routeLabel(v)).vehicles++;
  const routes = [...routeMap.values()]
    .sort((a, b) => (b.maxDelaySec ?? -Infinity) - (a.maxDelaySec ?? -Infinity))
    .slice(0, 10)
    .map(r => ({
      routeId: r.routeId,
      routeName: routeNameOf(r.routeId),
      maxDelayMin: r.maxDelaySec === null ? null : round1(r.maxDelaySec / 60),
      delayed5: r.delayed5, trips: r.trips, vehicles: r.vehicles,
    }));

  // 地図表示用に全車両の位置＋詳細（系統名・行先・次の停留所と到着予測）を出す。
  // 詳細は Mini Tokyo 3D 風ポップアップ用。次の停留所は最大3停＋終点に絞って
  // サイズを抑える（1台あたり詳細込みで約250バイト、2600台で約650KB見込み）。
  // 異常なフィードで肥大しないよう事業者あたり5000台を上限にする。
  const nowSec = Math.floor(Date.now() / 1000);
  const detailOf = v => {
    const info = tripInfoOf(v.tripId);
    const tu = tripUpdateByTrip.get(v.tripId);
    const stopName = id => (st && id && st.stops[id]) || null;
    let nextStops = [];
    let destName = info?.[1] || (st && v.tripId && st.tripDest[v.tripId]) || null;
    let destTime = null;
    if (tu?.stopUpdates?.length) {
      const upcoming = tu.stopUpdates
        .map(su => ({ name: stopName(su.stopId), time: su.arrTime ?? su.depTime }))
        .filter(su => su.name && su.time && su.time >= nowSec - 180);
      nextStops = upcoming.slice(0, 3);
      const last = tu.stopUpdates[tu.stopUpdates.length - 1];
      destName = destName || stopName(last.stopId);
      destTime = last.arrTime ?? last.depTime ?? null;
      // 終点が次の3停に入っていれば重複させない（フロント側でも判定する）
    }
    // RTが遅延しか出さない事業者（群馬系など）は、静的stop_timesの定刻＋遅延で予測する
    if (!nextStops.length && st?.tripStops?.[v.tripId]) {
      const list = st.tripStops[v.tripId];
      const curSeq = v.currentSeq ?? tu?.stopUpdates?.[0]?.seq ?? null;
      const delaySec = delayByTrip.get(v.tripId) ?? 0;
      const jst = new Date(Date.now() + 9 * 3600 * 1000);
      const epochOf = hhmm => {
        const [h, m] = hhmm.split(':').map(Number);
        if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
        return Math.floor(Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate(), h - 9, m) / 1000) + delaySec;
      };
      const upcoming = list
        .filter(([seq]) => curSeq === null || seq >= curSeq)
        .map(([, name, hhmm]) => ({ name, time: epochOf(hhmm) }))
        .filter(su => su.time && su.time >= nowSec - 180);
      nextStops = upcoming.slice(0, 3);
      const lastStop = list[list.length - 1];
      destName = destName || lastStop?.[1] || null;
      destTime = destTime ?? (lastStop ? epochOf(lastStop[2]) : null);
    }
    return {
      routeName: displayRouteName(v),
      headsign: destName,
      nextStops,
      destTime,
      hasPrediction: !!tu,
    };
  };
  const positions = vehicles
    .filter(v => v.lat !== null && v.lon !== null)
    .slice(0, 5000)
    .map(v => ({
      lat: Math.round(v.lat * 1e5) / 1e5,
      lon: Math.round(v.lon * 1e5) / 1e5,
      routeId: routeLabel(v),
      delayMin: delayByTrip.has(v.tripId) ? round1(delayByTrip.get(v.tripId) / 60) : null,
      timestamp: v.timestamp,
      ...detailOf(v),
    }));

  return {
    diag,
    operator: {
      id: op.id, name: op.name, prefectures: op.prefectures,
      vehicles: vehicles.length,
      tripUpdates: trips.length,
      delayed5, delayed10,
      maxDelayMin: delays.length ? round1(Math.max(...delays) / 60) : null,
      avgDelayMin: delays.length ? round1(delays.reduce((a, b) => a + b, 0) / delays.length / 60) : null,
      routes, positions,
    },
  };
}

async function main() {
  if (!targets.length) {
    console.error(`エラー: BUS_OPERATORS=${process.env.BUS_OPERATORS} に一致する事業者候補がありません。`);
    process.exit(2);
  }
  const operators = [], diagnostics = [];
  const cache = await loadStaticCache();
  // 同時実行を絞って提供元に優しく（事業者単位で4並列）
  const queue = [...targets];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const op = queue.shift();
      const { diag, operator } = await buildOperator(op, cache);
      diagnostics.push(diag);
      if (operator) operators.push(operator);
      console.log(`${op.id}: ${operator
        ? `vehicles=${operator.vehicles} trips=${operator.tripUpdates} delayed5=${operator.delayed5} maxDelayMin=${operator.maxDelayMin}`
        : '取得できず（診断参照）'}`);
    }
  }));
  const probeDiag = await probeKeiseiOdptBus(cache).catch(() => null);
  if (probeDiag) diagnostics.push(probeDiag);
  await saveStaticCache(cache);
  diagnostics.sort((a, b) => targets.findIndex(t => t.id === a.id) - targets.findIndex(t => t.id === b.id));
  operators.sort((a, b) => (b.maxDelayMin ?? -Infinity) - (a.maxDelayMin ?? -Infinity) || b.delayed10 - a.delayed10);

  if (!operators.length) {
    console.error('エラー: どの事業者も取得できませんでした。既存の bus-delay.json は変更していません。');
    console.error(JSON.stringify(diagnostics, null, 1));
    process.exit(1);
  }
  const out = {
    generatedAt: new Date().toISOString(),
    source: 'ODPT（公共交通オープンデータセンター）GTFS-RT',
    sample: false,
    operators, diagnostics,
  };
  await writeFile(`${OUT}.tmp`, JSON.stringify(out));
  await rename(`${OUT}.tmp`, OUT);
  console.log(`bus-delay: ${operators.length}事業者 -> ${OUT}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch(e => { console.error(e); process.exit(1); });
}
