// 路線ごとの駅の並び(odpt:Railway の stationOrder)を取得して data/network.json を作る。ルート検索用。
// 標準API(メトロ・都営など)とチャレンジAPI(JR東日本・東急・京王・東武など)の両方を使う。
import { writeFile } from 'node:fs/promises';
import { LINES, COMPANIES } from '../js/lines.js';
import { JR_MAP, INFO_MAP } from './maps.mjs';

const OUT = new URL('../data/network.json', import.meta.url);
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url.replace(/consumerKey=.*/, 'KEY')} -> HTTP ${r.status}`); return r.json(); };
const lineFor = (rid, title) => {
  const exact = LINES.find(l => l.odpt === rid); if (exact) return exact.id;
  const m = /^odpt\.Railway:([^.]+)\.(.+)$/.exec(rid || ''); if (!m) return null;
  if (m[1] === 'JR-East') return JR_MAP[m[2]] || null;
  if (['Tobu', 'Tokyu', 'Keio'].includes(m[1])) return INFO_MAP[m[2]] || null;
  if (m[1] === 'TWR') return 'rinkai'; if (m[1] === 'MIR') return 'tx';
  if (m[1] === 'TamaMonorail') return 'tama-mono'; if (m[1] === 'YokohamaMunicipal') return /Green/.test(m[2]) ? 'yokosub-green' : 'yokosub-blue';
  // 上のどれにも当てはまらない会社: 会社キーが一致し、路線名(旧名含む)が一致する路線
  // ODPTの事業者名とこちらの会社キーが違うものは対応表で引く(駅検索できる路線を増やすため)
  const OP_CO = { Keisei: 'keisei', SaitamaRailway: 'srr', Hokuso: 'hokuso', ToyoRapid: 'toyo', Minatomirai: 'mm21', YokohamaSeaside: 'seaside', ChibaMonorail: 'chibamono', Enoden: 'enoden', ShonanMonorail: 'shonanmono', SaitamaTransit: 'shuttle', Ryutetsu: 'ryutetsu', KantoRailway: 'kanto', Chichibu: 'chichibu', Jomo: 'joumo', Joshin: 'joshin', WataraseKeikoku: 'watarase', Yagan: 'yagan', IzuHakone: 'izuhakone', OdakyuHakone: 'hakone', Shibayama: 'shibayama', Choshi: 'choshi', Kominato: 'kominato', Isumi: 'isumi', Yamaman: 'yamaman' };
  const co = OP_CO[m[1]] || Object.keys(COMPANIES).find(k => k === m[1].toLowerCase().replace(/[^a-z]/g, '')) || null;
  const t = (title || '').replace(/線.*$/, '線');
  if (co) {
    const mine = LINES.filter(x => x.co === co);
    if (mine.length === 1) return mine[0].id;   // 1路線だけの会社はその路線
    if (t) { const l = mine.find(x => x.ja === title || x.ja === t || (x.alt || []).includes(title) || (x.alt || []).includes(t) || (title || '').endsWith(x.ja)); if (l) return l.id; }
  }
  return null;
};
const sources = [];
if (process.env.ODPT_TOKEN) sources.push(`https://api.odpt.org/api/v4/odpt:Railway?acl:consumerKey=${process.env.ODPT_TOKEN}`);
if (process.env.ODPT_CHALLENGE_TOKEN) sources.push(`https://api-challenge.odpt.org/api/v4/odpt:Railway?acl:consumerKey=${process.env.ODPT_CHALLENGE_TOKEN}`);
for (const op of ['TWR', 'MIR', 'YokohamaMunicipal', 'TamaMonorail', 'Toei',
  // 駅検索できる路線を増やすため、標準APIにある他事業者も事業者指定で取る
  'Keisei', 'SaitamaRailway', 'Hokuso', 'ToyoRapid', 'Minatomirai', 'YokohamaSeaside', 'ChibaMonorail',
  'Enoden', 'ShonanMonorail', 'SaitamaTransit', 'Ryutetsu', 'KantoRailway', 'Chichibu', 'Jomo', 'Joshin',
  'WataraseKeikoku', 'Yagan', 'IzuHakone', 'OdakyuHakone', 'Shibayama', 'Choshi', 'Kominato', 'Isumi', 'Yamaman'])
  if (process.env.ODPT_TOKEN) sources.push(`https://api.odpt.org/api/v4/odpt:Railway?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${process.env.ODPT_TOKEN}`);

const lines = {}, skipped = new Set();
// 駅の座標(odpt:Station)。地図表示用。同名駅は平均
const coordSrc = [];
if (process.env.ODPT_TOKEN) coordSrc.push(`https://api.odpt.org/api/v4/odpt:Station?acl:consumerKey=${process.env.ODPT_TOKEN}`);
if (process.env.ODPT_CHALLENGE_TOKEN) coordSrc.push(`https://api-challenge.odpt.org/api/v4/odpt:Station?acl:consumerKey=${process.env.ODPT_CHALLENGE_TOKEN}`);
if (process.env.ODPT_TOKEN) for (const op of ['TWR', 'MIR', 'YokohamaMunicipal', 'TamaMonorail', 'Toei', 'TokyoMetro'])
  coordSrc.push(`https://api.odpt.org/api/v4/odpt:Station?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${process.env.ODPT_TOKEN}`);
const acc = {}, sidAll = {};
for (const u of coordSrc) {
  try {
    const arr = await get(u); let n = 0;
    for (const st of arr) {
      const nm = st['odpt:stationTitle']?.ja, la = st['geo:lat'], lo = st['geo:long'];
      if (nm && st['owl:sameAs']) sidAll[st['owl:sameAs']] = nm;
      if (!nm || la == null || lo == null) continue;
      const o = acc[nm] || (acc[nm] = new Map()); o.set(`${la},${lo}`, [la, lo]); n++;
    }
    console.log(`station source: ${n} stations with coords (${u.slice(8, 30)})`);
  } catch (e) { console.warn('station source failed:', e.message); }
}
const coords = {};
for (const [nm, m] of Object.entries(acc)) { const v = [...m.values()]; coords[nm] = [+(v.reduce((a, b) => a + b[0], 0) / v.length).toFixed(5), +(v.reduce((a, b) => a + b[1], 0) / v.length).toFixed(5)]; }
for (const u of sources) {
  try {
    const arr = await get(u);
    console.log(`railway source: ${arr.length} railways (${u.slice(8, 30)})`);
    for (const r of arr) {
      const rid = r['owl:sameAs'], id = lineFor(rid, r['dc:title']), so = r['odpt:stationOrder'];
      if (!Array.isArray(so) || !so.length) continue;
      if (!id) { skipped.add(rid); continue; }
      const names = so.slice().sort((a, b) => a['odpt:index'] - b['odpt:index']).map(s => s['odpt:stationTitle']?.ja).filter(Boolean);
      if (names.length > (lines[id]?.length || 0)) lines[id] = names;   // 同じ路線が複数あれば長いほうを採用
    }
  } catch (e) { console.warn('network source failed:', e.message); }
}
console.log(`network: ${Object.keys(lines).length} lines mapped; skipped ${skipped.size} railways`, [...skipped].join(' '));
// 駅ID→駅名は、路線に出てくる駅だけ残す(走行位置の表示用)
const used = new Set(Object.values(lines).flat()), sid = {};
for (const [k, v] of Object.entries(sidAll)) if (used.has(v)) sid[k.replace(/^odpt\.Station:/, '')] = v;
console.log(`station ids kept: ${Object.keys(sid).length}`);
if (Object.keys(lines).length) await writeFile(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), loops: ['jr-yamanote'], lines, coords, sid }));
