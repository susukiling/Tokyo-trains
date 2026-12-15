// ODPT（公共交通オープンデータセンター）から関東圏バスデータを取得して
// bus/data/index.json と bus/data/operators/<事業者ID>.json / <事業者ID>.departures.json を作る。
// index.json 内の file / departuresFile は bus/index.html から見た相対パス（data/operators/...）。
//
// 使い方:
//   ODPT_TOKEN=xxxx ODPT_CHALLENGE_TOKEN=yyyy node scripts/build-bus-data.mjs
//   BUS_TIMETABLE=0 node scripts/build-bus-data.mjs   … 時刻表を取らない（軽い・速い）
//   BUS_OPERATORS=Toei,KantoBus node scripts/build-bus-data.mjs … 事業者を絞る
//
// トークンは環境変数でのみ受け取る。コードやデータファイルには書かない。
// トークンが無い／全事業者で取得できなかった場合は、既存データを壊さずにエラー終了する。

import { mkdir, writeFile, rename } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPERATORS } from './bus-operators.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCES = [
  // ODPT_API_BASE / ODPT_CHALLENGE_API_BASE はローカルモックでのテスト用（通常は未設定）
  { name: 'standard', base: process.env.ODPT_API_BASE || 'https://api.odpt.org/api/v4/', key: process.env.ODPT_TOKEN },
  { name: 'challenge', base: process.env.ODPT_CHALLENGE_API_BASE || 'https://api-challenge.odpt.org/api/v4/', key: process.env.ODPT_CHALLENGE_TOKEN },
].filter(s => s.key);

if (!SOURCES.length) {
  console.error('エラー: ODPTトークンが設定されていません。');
  console.error('  ODPT_TOKEN（標準API）か ODPT_CHALLENGE_TOKEN（チャレンジAPI）のどちらか、できれば両方を環境変数で渡してください。');
  console.error('  例: ODPT_TOKEN=xxxx ODPT_CHALLENGE_TOKEN=yyyy node scripts/build-bus-data.mjs');
  console.error('  GitHub Actions では Secrets の ODPT_TOKEN / ODPT_CHALLENGE_TOKEN を env に渡します（README参照）。');
  console.error('  既存の bus/data/ は変更していません。');
  process.exit(2);
}

const WANT_TIMETABLE = process.env.BUS_TIMETABLE !== '0';
const only = (process.env.BUS_OPERATORS || '').split(',').map(s => s.trim()).filter(Boolean);
const targets = only.length ? OPERATORS.filter(o => only.includes(o.id)) : OPERATORS;
if (!targets.length) {
  console.error(`エラー: BUS_OPERATORS=${process.env.BUS_OPERATORS} に一致する事業者候補がありません。`);
  process.exit(2);
}

const stoppedSources = new Set(); // 429 を受けた提供元はこの実行ではもう叩かない
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ODPT API を1回叩く。返り値: {ok, status, data, error}
async function fetchOdpt(source, type, operatorId, timeoutMs = 60000) {
  if (stoppedSources.has(source.name)) return { ok: false, status: 0, error: 'skipped (rate-limited earlier)' };
  const url = `${source.base}${type}?odpt:operator=odpt.Operator:${encodeURIComponent(operatorId)}&acl:consumerKey=${encodeURIComponent(source.key)}`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (res.status === 429) {
        stoppedSources.add(source.name);
        return { ok: false, status: 429, error: 'HTTP 429 (rate limit) — この提供元への以降のリクエストを中止' };
      }
      if (!res.ok) return { ok: false, status: res.status, error: `HTTP ${res.status}` };
      const data = await res.json();
      return { ok: true, status: 200, data: Array.isArray(data) ? data : [] };
    } catch (e) {
      if (attempt === 2) return { ok: false, status: 0, error: String(e.name === 'TimeoutError' ? `timeout (${timeoutMs}ms)` : e.message || e) };
      await sleep(1000 * (attempt + 1) ** 2);
    }
  }
}

const titleJa = v => (typeof v === 'string' ? v : v?.ja || v?.en || '');
const idSuffix = id => String(id || '').split(':').pop().split('.').pop();
const toMinutes = t => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};
const calendarCode = cal => {
  const c = String(cal || '');
  if (/Weekday/i.test(c)) return 'w';
  if (/Saturday/i.test(c) && !/Holiday/i.test(c)) return 's';
  if (/Sunday|Holiday/i.test(c)) return 'h';
  return 'w'; // 不明なものは平日扱い（診断には残らないので README に注記）
};

// 事業者1社分を取得して正規化する
async function buildOperator(op) {
  const diag = { id: op.id, name: op.name, verifiedId: !!op.verified, sources: {} };
  const patternMap = new Map(); // owl:sameAs -> pattern
  const stopMap = new Map();    // owl:sameAs -> stop
  const departures = new Map(); // stopId -> [[minutes, patternId, destName, cal], ...]

  const addStop = (id, name, extra = {}) => {
    if (!id) return null;
    const cur = stopMap.get(id);
    if (cur) {
      if (!cur.name && name) cur.name = name;
      for (const k of ['kana', 'lat', 'lon', 'number']) if (cur[k] == null && extra[k] != null) cur[k] = extra[k];
      return cur;
    }
    const stop = { id, name: name || idSuffix(id), ...extra };
    stopMap.set(id, stop);
    return stop;
  };

  for (const source of SOURCES) {
    const sd = {};
    diag.sources[source.name] = sd;

    // 系統（停留所順つき）
    const patterns = await fetchOdpt(source, 'odpt:BusroutePattern', op.id);
    sd.patterns = patterns.ok ? patterns.data.length : patterns.error;
    if (patterns.ok) {
      for (const p of patterns.data) {
        const pid = p['owl:sameAs'];
        if (!pid || patternMap.has(pid)) continue;
        const order = [...(p['odpt:busstopPoleOrder'] || [])]
          .sort((a, b) => (a['odpt:index'] ?? 0) - (b['odpt:index'] ?? 0));
        const stopIds = [];
        for (const o of order) {
          const sid = o['odpt:busstopPole'];
          if (!sid) continue;
          addStop(sid, titleJa(o['odpt:busstopPoleTitle']));
          stopIds.push(sid);
        }
        patternMap.set(pid, {
          id: pid,
          title: titleJa(p['dc:title']) || idSuffix(p['odpt:busroute']) || idSuffix(pid),
          route: p['odpt:busroute'] || '',
          direction: titleJa(p['odpt:direction']) || '',
          stopIds,
        });
      }
    }

    // バス停（標柱）
    const poles = await fetchOdpt(source, 'odpt:BusstopPole', op.id);
    sd.stops = poles.ok ? poles.data.length : poles.error;
    if (poles.ok) {
      for (const s of poles.data) {
        addStop(s['owl:sameAs'], titleJa(s['dc:title']) || titleJa(s['odpt:busstopPoleTitle']), {
          kana: titleJa(s['odpt:kana']) || titleJa(s['odpt:busstopPoleKana']) || undefined,
          lat: typeof s['geo:lat'] === 'number' ? s['geo:lat'] : undefined,
          lon: typeof s['geo:long'] === 'number' ? s['geo:long'] : undefined,
          number: s['odpt:busstopPoleNumber'] || undefined,
        });
      }
    }

    if (!WANT_TIMETABLE) { sd.timetable = 'skipped (BUS_TIMETABLE=0)'; continue; }

    // 時刻表1: 停留所別時刻表
    const poleTt = await fetchOdpt(source, 'odpt:BusstopPoleTimetable', op.id, 180000);
    sd.busstopPoleTimetable = poleTt.ok ? poleTt.data.length : poleTt.error;
    if (poleTt.ok) {
      for (const tt of poleTt.data) {
        const sid = tt['odpt:busstopPole'];
        const cal = calendarCode(tt['odpt:calendar']);
        const pid = tt['odpt:busroutePattern'] || '';
        for (const o of tt['odpt:busstopPoleTimetableObject'] || []) {
          const min = toMinutes(o['odpt:departureTime']);
          if (!sid || min == null) continue;
          const destId = o['odpt:destinationBusstopPole'] || (o['odpt:destinationBusstopPole'] ? '' : '');
          const dest = titleJa(o['odpt:destinationBusstopPoleTitle']) || (destId ? stopMap.get(destId)?.name || idSuffix(destId) : '');
          if (!departures.has(sid)) departures.set(sid, []);
          departures.get(sid).push([min, o['odpt:busroutePattern'] || pid, dest, cal]);
        }
      }
    }

    // 時刻表2: 便別時刻表（停留所別が無い事業者向け。両方ある場合は重複を後で除く）
    if (!poleTt.ok || poleTt.data.length === 0) {
      const busTt = await fetchOdpt(source, 'odpt:BusTimetable', op.id, 180000);
      sd.busTimetable = busTt.ok ? busTt.data.length : busTt.error;
      if (busTt.ok) {
        for (const tt of busTt.data) {
          const cal = calendarCode(tt['odpt:calendar']);
          const pid = tt['odpt:busroutePattern'] || '';
          const objs = tt['odpt:busTimetableObject'] || [];
          const last = objs[objs.length - 1];
          const dest = last ? stopMap.get(last['odpt:busstopPole'])?.name || idSuffix(last['odpt:busstopPole']) : '';
          for (const o of objs) {
            const sid = o['odpt:busstopPole'];
            const min = toMinutes(o['odpt:departureTime'] || o['odpt:arrivalTime']);
            if (!sid || min == null) continue;
            if (!departures.has(sid)) departures.set(sid, []);
            departures.get(sid).push([min, pid, dest, cal]);
          }
        }
      }
    }
  }

  // コンパクト化: 停留所・系統を配列化し、参照をインデックスにする
  const stops = [...stopMap.values()];
  const stopIndex = new Map(stops.map((s, i) => [s.id, i]));
  const patterns = [...patternMap.values()].filter(p => p.stopIds.length >= 2);
  const patternIndex = new Map(patterns.map((p, i) => [p.id, i]));

  const outPatterns = patterns.map(p => ({
    title: p.title,
    ...(p.direction ? { direction: p.direction } : {}),
    stops: p.stopIds.map(id => stopIndex.get(id)).filter(i => i != null),
  })).filter(p => p.stops.length >= 2);

  const outStops = stops.map(s => ({
    name: s.name,
    ...(s.kana ? { kana: s.kana } : {}),
    ...(s.lat != null ? { lat: s.lat, lon: s.lon } : {}),
    ...(s.number ? { number: String(s.number) } : {}),
  }));

  // 出発時刻: {停留所index: [[分, 系統index, 行き先名, 曜日コード], ...]} 重複除去・ソート
  const outDepartures = {};
  let departureCount = 0;
  for (const [sid, list] of departures) {
    const si = stopIndex.get(sid);
    if (si == null) continue;
    const seen = new Set();
    const rows = [];
    for (const [min, pid, dest, cal] of list) {
      const pi = patternIndex.get(pid);
      const row = [min, pi == null ? -1 : pi, dest || '', cal];
      const key = row.join('|');
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push(row);
    }
    rows.sort((a, b) => a[0] - b[0]);
    if (rows.length) { outDepartures[si] = rows; departureCount += rows.length; }
  }

  diag.result = { patterns: outPatterns.length, stops: outStops.length, departures: departureCount };
  return { diag, stops: outStops, patterns: outPatterns, departures: outDepartures };
}

async function writeJsonAtomic(path, obj) {
  await mkdir(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  await writeFile(tmp, JSON.stringify(obj));
  await rename(tmp, path);
}

const index = {
  generatedAt: new Date().toISOString(),
  source: 'ODPT（公共交通オープンデータセンター）',
  operators: [],
  diagnostics: [],
};

for (const op of targets) {
  process.stdout.write(`${op.id} (${op.name}) ... `);
  const { diag, stops, patterns, departures } = await buildOperator(op);
  index.diagnostics.push(diag);
  console.log(`系統${diag.result.patterns} 停留所${diag.result.stops} 出発時刻${diag.result.departures}`);
  if (!patterns.length && !stops.length) continue; // 取得できなかった事業者は載せない

  const file = `data/operators/${op.id}.json`;
  const departuresFile = `data/operators/${op.id}.departures.json`;
  await writeJsonAtomic(join(ROOT, 'bus', file), {
    id: op.id, name: op.name, prefectures: op.prefectures, stops, patterns,
  });
  const hasDepartures = Object.keys(departures).length > 0;
  if (hasDepartures) await writeJsonAtomic(join(ROOT, 'bus', departuresFile), departures);
  index.operators.push({
    id: op.id, name: op.name, prefectures: op.prefectures, file,
    ...(hasDepartures ? { departuresFile } : {}),
    counts: diag.result,
  });
}

if (!index.operators.length) {
  console.error('エラー: どの事業者からもデータを取得できませんでした。トークンと事業者IDを確認してください。');
  console.error('診断:', JSON.stringify(index.diagnostics, null, 2));
  console.error('既存の bus/data/index.json は変更していません。');
  process.exit(1);
}

await writeJsonAtomic(join(ROOT, 'bus/data/index.json'), index);
const total = index.operators.reduce((a, o) => ({
  patterns: a.patterns + o.counts.patterns,
  stops: a.stops + o.counts.stops,
  departures: a.departures + o.counts.departures,
}), { patterns: 0, stops: 0, departures: 0 });
console.log(`\n完了: ${index.operators.length}/${targets.length} 事業者 / 系統 ${total.patterns} / 停留所 ${total.stops} / 出発時刻 ${total.departures}`);
console.log('取得できなかった候補は bus/data/index.json の diagnostics を見てください。');
