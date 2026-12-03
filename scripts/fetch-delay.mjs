// 遅延情報を取得して data/delay.json に書き出す。GitHub Actionsから5分おきに実行。
//  1) 有志の鉄道遅延情報JSON (tetsudo.rti-giken.jp) … 遅延中の路線一覧
//  2) ODPT (公共交通オープンデータセンター) … 東京メトロ・都営など。環境変数 ODPT_TOKEN があれば使う
// どちらも非公式/外部サービスです。利用規約を確認のうえ、負荷をかけないよう5分以上の間隔で使ってください。
import { readFile, writeFile } from 'node:fs/promises';
import { LINES, COMPANIES } from '../js/lines.js';

const OUT = new URL('../data/delay.json', import.meta.url);
const RTI_URL = 'https://tetsudo.rti-giken.jp/free/delay.json';

const classify = (text = '') => {
  text = text.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
  if (/(遅延|遅れ|乱れ|見合わせ|運休)(は|が)?(ありません|ございません|ない)|平常どおり|平常通り|通常どおり|通常通り/.test(text) && !/見合わせています|運転を中止/.test(text)) return 'normal';
  if (/見合わせ|運休|運転中止|不通/.test(text)) return 'suspended';
  if (/再開/.test(text)) return 'resumed';
  if (/遅延|遅れ|ダイヤ乱れ|ダイヤが乱れ/.test(text)) return 'delay';
  if (/平常|通常/.test(text)) return 'normal';
  return 'other';
};
const norm = s => (s || '').replace(/[()（）\s]/g, '');

async function getJson(url, ms = 20000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { 'User-Agent': 'tokyo-trains-board (github.com/susukiling/tokyo-trains)' } });
    if (!r.ok) throw new Error(`${url} -> HTTP ${r.status}`);
    return await r.json();
  } catch (e) {
    // fetch failed の本当の理由(DNS/証明書/接続拒否など)を出す
    const c = e.cause ? ` cause=${e.cause.code || ''} ${e.cause.message || e.cause}` : '';
    throw new Error(`${e.message}${c} (${url})`);
  } finally { clearTimeout(t); }
}

// 遅延項目 {name, company} を路線マスタに対応づける
function matchLine(item) {
  const name = norm(item.name), comp = norm(item.company);
  const cands = LINES.filter(l => {
    const keys = [l.ja, ...l.alt].map(norm);
    const nameHit = keys.some(k => k === name || (k.length >= 3 && name.includes(k)) || (name.length >= 3 && k.includes(name)));
    if (!nameHit) return false;
    const kws = COMPANIES[l.co].kw.map(norm);
    return comp === '' || kws.some(k => comp.includes(k) || k.includes(comp));
  });
  // JR東日本の「JR」は短すぎて他社に誤一致するので、複数ヒット時は会社一致の強いものを優先
  return cands;
}

const result = { ok: false, updatedAt: new Date().toISOString(), sources: [], lines: {}, unmatched: [] };
let prev = null;
try { prev = JSON.parse(await readFile(OUT, 'utf8')); } catch {}

try {
  const items = await getJson(RTI_URL);
  result.sources.push('rti-giken');
  for (const it of items) {
    const hits = matchLine(it);
    if (!hits.length) { result.unmatched.push(`${it.company}/${it.name}`); continue; }
    for (const l of hits) result.lines[l.id] = { s: 'delay', t: '' };
  }
  result.ok = true;
} catch (e) { console.warn('rti-giken failed:', e.message); }

if (process.env.ODPT_TOKEN) {
  try {
    const info = await getJson(`https://api.odpt.org/api/v4/odpt:TrainInformation?acl:consumerKey=${process.env.ODPT_TOKEN}`);
    result.sources.push('odpt');
    for (const it of info) {
      if (!globalThis.__odptDumped) { globalThis.__odptDumped = 1; console.log('ODPT item keys:', Object.keys(it).join(',')); }
      const l = LINES.find(x => x.odpt && x.odpt === it['odpt:railway']);
      if (!l) continue;
      const rg = it['odpt:trainInformationRange'] || it['odpt:trainInformationArea'] || it['odpt:trainInformationStation'];
      const r = typeof rg === 'string' ? rg : (rg?.ja || '');
      const ja = it['odpt:trainInformationText']?.ja || '';
      const en = it['odpt:trainInformationText']?.en || '';
      const st = it['odpt:trainInformationStatus']?.ja || '';
      const s = st || ja ? classify(st + ja) : 'normal';
      result.lines[l.id] = { s, t: ja, te: en, ...(r ? { r } : {}) };
    }
    result.ok = true;
  } catch (e) { console.warn('odpt failed:', e.message); }
}

if (!result.ok && prev) {
  // 取得失敗時は前回の内容を残しつつ「古い」ことが分かるようにする
  prev.stale = true;
  await writeFile(OUT, JSON.stringify(prev, null, 1));
  console.warn('keeping previous data (stale)');
} else {
  await writeFile(OUT, JSON.stringify(result, null, 1));
  console.log(`ok=${result.ok} delayed=${Object.keys(result.lines).length} unmatched=${result.unmatched.length}`);
  if (result.unmatched.length) console.log('unmatched:', result.unmatched.join(', '));
}
