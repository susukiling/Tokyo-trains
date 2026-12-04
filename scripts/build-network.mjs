// 路線ごとの駅の並び(odpt:Railway の stationOrder)を取得して data/network.json を作る。ルート検索用。
// 標準API(メトロ・都営など)とチャレンジAPI(JR東日本・東急・京王・東武など)の両方を使う。
import { writeFile } from 'node:fs/promises';
import { LINES } from '../js/lines.js';
import { JR_MAP, INFO_MAP } from './maps.mjs';

const OUT = new URL('../data/network.json', import.meta.url);
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url.replace(/consumerKey=.*/, 'KEY')} -> HTTP ${r.status}`); return r.json(); };
const lineFor = rid => {
  const exact = LINES.find(l => l.odpt === rid); if (exact) return exact.id;
  const m = /^odpt\.Railway:([^.]+)\.(.+)$/.exec(rid || ''); if (!m) return null;
  if (m[1] === 'JR-East') return JR_MAP[m[2]] || null;
  if (['Tobu', 'Tokyu', 'Keio'].includes(m[1])) return INFO_MAP[m[2]] || null;
  if (m[1] === 'TWR') return 'rinkai'; if (m[1] === 'MIR') return 'tx';
  if (m[1] === 'TamaMonorail') return 'tama-mono'; if (m[1] === 'YokohamaMunicipal') return /Green/.test(m[2]) ? 'yokosub-green' : 'yokosub-blue';
  return null;
};
const sources = [];
if (process.env.ODPT_TOKEN) sources.push(`https://api.odpt.org/api/v4/odpt:Railway?acl:consumerKey=${process.env.ODPT_TOKEN}`);
if (process.env.ODPT_CHALLENGE_TOKEN) sources.push(`https://api-challenge.odpt.org/api/v4/odpt:Railway?acl:consumerKey=${process.env.ODPT_CHALLENGE_TOKEN}`);
for (const op of ['TWR', 'MIR', 'YokohamaMunicipal', 'TamaMonorail', 'Toei'])
  if (process.env.ODPT_TOKEN) sources.push(`https://api.odpt.org/api/v4/odpt:Railway?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${process.env.ODPT_TOKEN}`);

const lines = {}, skipped = new Set();
for (const u of sources) {
  try {
    const arr = await get(u);
    console.log(`railway source: ${arr.length} railways (${u.slice(8, 30)})`);
    for (const r of arr) {
      const rid = r['owl:sameAs'], id = lineFor(rid), so = r['odpt:stationOrder'];
      if (!Array.isArray(so) || !so.length) continue;
      if (!id) { skipped.add(rid); continue; }
      const names = so.slice().sort((a, b) => a['odpt:index'] - b['odpt:index']).map(s => s['odpt:stationTitle']?.ja).filter(Boolean);
      if (names.length > (lines[id]?.length || 0)) lines[id] = names;   // 同じ路線が複数あれば長いほうを採用
    }
  } catch (e) { console.warn('network source failed:', e.message); }
}
console.log(`network: ${Object.keys(lines).length} lines mapped; skipped ${skipped.size} railways`, [...skipped].slice(0, 40).join(' '));
if (Object.keys(lines).length) await writeFile(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), loops: ['jr-yamanote'], lines }));
