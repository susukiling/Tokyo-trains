// 路線ごとの駅の並び(odpt:Railway の stationOrder)を取得して data/network.json を作る。ルート検索用。
// 標準API(メトロ・都営など)とチャレンジAPI(JR東日本・東急・京王・東武など)の両方を使う。
import { writeFile, readFile } from 'node:fs/promises';
import { LINES, COMPANIES } from '../js/lines.js';
import { fixBranchLines } from '../js/route.js';
import { JR_MAP, INFO_MAP } from './maps.mjs';

const OUT = new URL('../data/network.json', import.meta.url);
const get = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${url.replace(/consumerKey=.*/, 'KEY')} -> HTTP ${r.status}`); return r.json(); };
// 取得元は数十件あるが互いに独立。逐次だと開始が数分遅れるため同時6本で並列取得する。
async function pool(items, n, fn) { let i = 0; await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) await fn(items[i++]); })); }
const lineFor = (rid, title) => {
  const exact = LINES.find(l => l.odpt === rid); if (exact) return exact.id;
  const m = /^odpt\.Railway:([^.]+)\.(.+)$/.exec(rid || ''); if (!m) return null;
  if (m[1] === 'JR-East') return JR_MAP[m[2]] || null;
  if (['Tobu', 'Tokyu', 'Keio'].includes(m[1])) return INFO_MAP[m[2]] || null;
  if (m[1] === 'TWR') return 'rinkai'; if (m[1] === 'MIR') return 'tx';
  if (m[1] === 'TamaMonorail') return 'tama-mono'; if (m[1] === 'YokohamaMunicipal') return /Green/.test(m[2]) ? 'yokosub-green' : 'yokosub-blue';
  // 実データの駅ID(sid)で確認できた路線IDは直接対応付ける(タイトル表記ゆれに依存しない)
  const RID_MAP = { 'Keisei.Main': 'keisei-main', 'Keisei.Oshiage': 'keisei-oshiage', 'Keisei.Kanamachi': 'keisei-kanamachi', 'Keisei.Chiba': 'keisei-chiba', 'Keisei.Chihara': 'keisei-chihara', 'Keisei.HigashiNarita': 'keisei-higashinarita', 'Keisei.NaritaSkyAccess': 'keisei-narita-airport', 'Keisei.Matsudo': 'keisei-matsudo', 'SaitamaRailway.SaitamaRailway': 'srr', 'Enoden.Enoden': 'enoden', 'Hokuso.Hokuso': 'hokuso', 'Minatomirai.Minatomirai': 'minatomirai', 'SaitamaTransit.NewShuttle': 'shuttle' };
  if (RID_MAP[`${m[1]}.${m[2]}`]) return RID_MAP[`${m[1]}.${m[2]}`];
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
const EXTRA_OPS = ['Keisei', 'SaitamaRailway', 'Hokuso', 'ToyoRapid', 'Minatomirai', 'YokohamaSeaside', 'ChibaMonorail',
  'Enoden', 'ShonanMonorail', 'SaitamaTransit', 'Ryutetsu', 'KantoRailway', 'Chichibu', 'Jomo', 'Joshin',
  'WataraseKeikoku', 'Yagan', 'IzuHakone', 'OdakyuHakone', 'Shibayama', 'Choshi', 'Kominato', 'Isumi', 'Yamaman'];
const APIS = [
  { base: 'https://api.odpt.org/api/v4', token: process.env.ODPT_TOKEN },
  { base: 'https://api-challenge.odpt.org/api/v4', token: process.env.ODPT_CHALLENGE_TOKEN },
].filter(a => a.token);
const sources = APIS.map(api => ({ api, url: `${api.base}/odpt:Railway?acl:consumerKey=${api.token}` }));
// 駅検索できる路線を増やすため、標準APIにある他事業者も事業者指定で取る
for (const op of ['TWR', 'MIR', 'YokohamaMunicipal', 'TamaMonorail', 'Toei', ...EXTRA_OPS])
  if (process.env.ODPT_TOKEN) sources.push({ api: APIS[0], url: `${APIS[0].base}/odpt:Railway?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${process.env.ODPT_TOKEN}` });

const lines = {}, skipped = new Set(), noOrder = new Set(), noNames = new Set();
// 駅の座標(odpt:Station)。地図表示用。同名駅は平均
const coordSrc = [];
if (process.env.ODPT_TOKEN) coordSrc.push(`https://api.odpt.org/api/v4/odpt:Station?acl:consumerKey=${process.env.ODPT_TOKEN}`);
if (process.env.ODPT_CHALLENGE_TOKEN) coordSrc.push(`https://api-challenge.odpt.org/api/v4/odpt:Station?acl:consumerKey=${process.env.ODPT_CHALLENGE_TOKEN}`);
if (process.env.ODPT_TOKEN) for (const op of ['TWR', 'MIR', 'YokohamaMunicipal', 'TamaMonorail', 'Toei', 'TokyoMetro', ...EXTRA_OPS])
  coordSrc.push(`https://api.odpt.org/api/v4/odpt:Station?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${process.env.ODPT_TOKEN}`);
const acc = {}, sidAll = {};
await pool(coordSrc, 6, async u => {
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
});
const ridApi = new Map();   // 路線ID -> {rid, api}(座標の路線単位取得用)
await pool(sources, 6, async ({ api, url: u }) => {
  try {
    const arr = await get(u);
    console.log(`railway source: ${arr.length} railways (${u.slice(8, 30)})`);
    for (const r of arr) {
      const rid = r['owl:sameAs'], id = lineFor(rid, r['dc:title']), so = r['odpt:stationOrder'];
      if (!id) { skipped.add(rid); continue; }
      if (rid && !ridApi.has(id)) ridApi.set(id, { rid, api });
      if (!Array.isArray(so) || !so.length) { noOrder.add(rid); continue; }
      // 事業者によっては stationOrder に駅名が無く駅IDだけ入っている。odpt:Station で引いた駅名で補う
      const names = so.slice().sort((a, b) => a['odpt:index'] - b['odpt:index'])
        .map(s => s['odpt:stationTitle']?.ja || sidAll[s['odpt:station']]).filter(Boolean);
      if (!names.length) { noNames.add(rid); continue; }
      // 同じ路線が複数あれば長いほうを採用。短いほうにしか無い駅(方南町支線など)は
      // 捨てられるので、気づけるよう警告を出す(表示側の補正で足している支線もある)
      const cur = lines[id], [main, other] = !cur || names.length > cur.length ? [names, cur || []] : [cur, names];
      lines[id] = main;
      const lost = other.filter(n => !main.includes(n));
      if (lost.length) console.warn(`::warning::${id}: ${rid} の駅が捨てられます ${lost.join(' ')}`);
    }
  } catch (e) { console.warn('network source failed:', e.message); }
});
// ODPTに stationOrder が無い路線(京成・埼玉高速・江ノ電など)は静的駅順で補う
try {
  const stat = JSON.parse(await readFile(new URL('./static-lines.json', import.meta.url), 'utf8'));
  const filled = [];
  for (const [id, names] of Object.entries(stat)) {
    if (id.startsWith('_') || !Array.isArray(names) || !names.length) continue;
    if (!lines[id]) { lines[id] = names; filled.push(id); }
  }
  // 同名別駅(千葉モノレール栄町など)の距離ガード用座標
  for (const [nm, v] of Object.entries(stat._coords || {})) if (!acc[nm]) acc[nm] = new Map([[v.join(','), v]]);
  console.log(`network: static station order filled ${filled.length} lines:`, filled.join(' '));
} catch (e) { console.warn('static lines failed:', e.message); }
// 京葉線の分岐(西船橋支線・武蔵野線直通)を正しい接続に直す。再生成で戻らないよう生成側でも適用
const fixedLines = fixBranchLines(lines);
for (const k of Object.keys(lines)) delete lines[k];
Object.assign(lines, fixedLines);
// 座標の補完: 無指定の odpt:Station は取得上限(1000件)で JR・京成などの駅が大量に欠け、
// 徒歩連絡ペアの選定から漏れて同じ場所の駅同士が大回りになる(幕張本郷⇔京成幕張本郷など)。
// 座標が欠けた駅を含む路線だけ、路線単位(odpt:railway)で駅を取得して補う。
{
  const usedSt = new Set(Object.values(lines).flat());
  const needLines = Object.entries(lines).filter(([, st]) => st.some(nm => !acc[nm])).map(([id]) => id);
  let queries = 0, added = 0;
  await pool(needLines, 6, async id => {
    const ent = ridApi.get(id); if (!ent) return;
    try {
      const arr = await get(`${ent.api.base}/odpt:Station?odpt:railway=${encodeURIComponent(ent.rid)}&acl:consumerKey=${ent.api.token}`);
      queries++;
      for (const st of arr) {
        const nm = st['odpt:stationTitle']?.ja, la = st['geo:lat'], lo = st['geo:long'];
        if (nm && st['owl:sameAs']) sidAll[st['owl:sameAs']] = nm;
        if (!nm || la == null || lo == null) continue;
        if (!acc[nm]) added++;
        const o = acc[nm] || (acc[nm] = new Map()); o.set(`${la},${lo}`, [la, lo]);
      }
    } catch (e) { console.warn('station by railway failed:', id, e.message); }
  });
  const have = [...usedSt].filter(nm => acc[nm]).length;
  console.log(`coords: ${have}/${usedSt.size} stations (railway queries ${queries}, added ${added})`);
}
const coords = {};
for (const [nm, m] of Object.entries(acc)) { const v = [...m.values()]; coords[nm] = [+(v.reduce((a, b) => a + b[0], 0) / v.length).toFixed(5), +(v.reduce((a, b) => a + b[1], 0) / v.length).toFixed(5)]; }
console.log(`network: ${Object.keys(lines).length} lines mapped; skipped ${skipped.size} railways`, [...skipped].join(' '));
console.log(`network: no stationOrder ${noOrder.size}:`, [...noOrder].join(' '));
console.log(`network: stationOrder without names ${noNames.size}:`, [...noNames].join(' '));
// 駅ID→駅名は、路線に出てくる駅だけ残す(走行位置の表示用)
const used = new Set(Object.values(lines).flat()), sid = {};
for (const [k, v] of Object.entries(sidAll)) if (used.has(v)) sid[k.replace(/^odpt\.Station:/, '')] = v;
console.log(`station ids kept: ${Object.keys(sid).length}`);
if (Object.keys(lines).length) await writeFile(OUT, JSON.stringify({ updatedAt: new Date().toISOString(), loops: ['jr-yamanote'], lines, coords, sid }));

export { lineFor };
