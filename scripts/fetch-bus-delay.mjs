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
// trips:    [{tripId, routeId, delaySec|null}]
// vehicles: [{tripId, routeId, lat, lon, timestamp, stopId}]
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
      trips.push({
        tripId: trip ? str(trip, 1) : '',
        routeId: trip ? str(trip, 5) : '',
        delaySec: delay,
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

const round1 = x => Math.round(x * 10) / 10;

async function buildOperator(op) {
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
  const delayByTrip = new Map(trips.filter(t => t.tripId && t.delaySec !== null).map(t => [t.tripId, t.delaySec]));
  const delays = trips.map(t => t.delaySec).filter(d => d !== null);
  const delayed5 = delays.filter(d => d >= 300).length;
  const delayed10 = delays.filter(d => d >= 600).length;

  // 系統（route_id）ごとの集計
  // route_id が無いフィード（群馬系など）は trip_id 内の「系統XXX」を系統名として使う
  const routeLabel = x => x.routeId || (String(x.tripId || '').match(/系統[^\s_]+/)?.[0] ?? '');
  const routeMap = new Map();
  const routeOf = routeId => {
    const key = routeId || '(系統不明)';
    if (!routeMap.has(key)) routeMap.set(key, { routeId: key, maxDelaySec: null, delayed5: 0, trips: 0, vehicles: 0 });
    return routeMap.get(key);
  };
  for (const t of trips) {
    const r = routeOf(routeLabel(t));
    r.trips++;
    if (t.delaySec !== null) {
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
      maxDelayMin: r.maxDelaySec === null ? null : round1(r.maxDelaySec / 60),
      delayed5: r.delayed5, trips: r.trips, vehicles: r.vehicles,
    }));

  // 地図表示用に全車両の位置を出す（1台あたり約90バイト。
  // 関東圏全事業者でも数千台規模で、JSONは数百KB程度に収まる見込み。
  // 異常なフィードで肥大しないよう事業者あたり5000台を上限にする）
  const positions = vehicles
    .filter(v => v.lat !== null && v.lon !== null)
    .slice(0, 5000)
    .map(v => ({
      lat: Math.round(v.lat * 1e5) / 1e5,
      lon: Math.round(v.lon * 1e5) / 1e5,
      routeId: routeLabel(v),
      delayMin: delayByTrip.has(v.tripId) ? round1(delayByTrip.get(v.tripId) / 60) : null,
      timestamp: v.timestamp,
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
  // 同時実行を絞って提供元に優しく（事業者単位で4並列）
  const queue = [...targets];
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (queue.length) {
      const op = queue.shift();
      const { diag, operator } = await buildOperator(op);
      diagnostics.push(diag);
      if (operator) operators.push(operator);
      console.log(`${op.id}: ${operator
        ? `vehicles=${operator.vehicles} trips=${operator.tripUpdates} delayed5=${operator.delayed5} maxDelayMin=${operator.maxDelayMin}`
        : '取得できず（診断参照）'}`);
    }
  }));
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
