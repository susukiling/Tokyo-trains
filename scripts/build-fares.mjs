// ODPTの運賃(odpt:RailwayFare)と駅時刻表(odpt:StationTimetable)を fares.json / timetable.json にまとめる。
// 運賃APIは1回1000件で打ち切られるため、駅(fromStation)ごとに取得する。
import { writeFile } from 'node:fs/promises';
const T = process.env.ODPT_TOKEN, C = process.env.ODPT_CHALLENGE_TOKEN;
const STD = 'https://api.odpt.org/api/v4/', CH = 'https://api-challenge.odpt.org/api/v4/';
const OPS = [ // [会社key, ODPT operator, base, key, 運賃を取るか]
  ['tm', 'TokyoMetro', STD, T, true], ['toei', 'Toei', STD, T, true],
  ['jre', 'JR-East', CH, C, false], ['tokyu', 'Tokyu', CH, C, true], ['keio', 'Keio', CH, C, true],
  ['tobu', 'Tobu', CH, C, true], ['keikyu', 'Keikyu', CH, C, true], ['seibu', 'Seibu', CH, C, true]];
const codes = {};
const get = async url => { for (let i = 0; i < 6; i++) { try { const r = await fetch(url); if (r.ok) return await r.json(); codes[r.status] = (codes[r.status] || 0) + 1; if (r.status === 404) return []; if (i === 5) console.log('giving up', r.status, url.replace(/consumerKey=.*/, 'KEY')); } catch (e) { codes[e.code || 'err'] = (codes[e.code || 'err'] || 0) + 1; } await new Promise(r => setTimeout(r, 1000 * (i + 1) ** 2)); } return null; };
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const x = items[i++]; await fn(x); } })); }
const hm = s => { const m = /^(\d{1,2}):(\d{2})$/.exec(s || ''); return m ? [+m[1], +m[2]] : null; };

const fares = {}, tt = {};
for (const [co, op, base, key, wantFare] of OPS) {
  if (!key) { console.log(co, 'skip (no token)'); continue; }
  const A = o => `${base}${o}${o.includes('?') ? '&' : '?'}acl:consumerKey=${key}`;
  const stations = await get(A(`odpt:Station?odpt:operator=odpt.Operator:${op}`)) || [];
  const name = new Map(stations.map(s => [s['owl:sameAs'], s['odpt:stationTitle']?.ja]).filter(x => x[1]));
  let nf = 0, nt = 0, fail = 0;
  const F = fares[co] = {};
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
      const cal = /Weekday$/.test(t['odpt:calendar'] || '') ? 'w' : /SaturdayHoliday$/.test(t['odpt:calendar'] || '') ? 'h' : null; if (!cal) continue;
      const byDest = {};
      for (const o of t['odpt:stationTimetableObject'] || []) {
        const d = hm(o['odpt:departureTime']); if (!d) continue;
        const dest = (o['odpt:destinationStation'] || [])[0]; const dn = name.get(dest) || (dest || '').split('.').pop();
        (byDest[dn] ||= []).push(d[0] * 60 + d[1]);
      }
      for (const [dn, mins] of Object.entries(byDest)) { out.push([dn, cal, mins.sort((a, b) => a - b).map((m, i, a) => i ? m - a[i - 1] : m).join(',')]); nt++; }
    }
  });
  console.log(co, 'stations', stations.length, 'fares', nf, 'timetable rows', nt, 'failed', fail, JSON.stringify(codes));
}
for (const k of Object.keys(fares)) if (!Object.keys(fares[k]).length) delete fares[k];
const stamp = new Date().toISOString();
await writeFile(new URL('../data/fares.json', import.meta.url), JSON.stringify({ updatedAt: stamp, fares }));
await writeFile(new URL('../data/timetable.json', import.meta.url), JSON.stringify({ updatedAt: stamp, tt }));
console.log('written');
