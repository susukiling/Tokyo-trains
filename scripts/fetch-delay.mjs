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
  if (!process.env.USE_RTI) throw new Error('skipped (GitHub runnersからは接続できず、規約も未確認のため既定で無効。USE_RTI=1で有効)');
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
    try { info.push(...await getJson(`https://api.odpt.org/api/v4/odpt:TrainInformation?odpt:operator=odpt.Operator:TWR&acl:consumerKey=${process.env.ODPT_TOKEN}`)); } catch (e) { console.warn('twr failed:', e.message); }
    // 追加のODPT運行情報(標準API・オペレーター指定): つくばエクスプレス(MIR)、横浜市営地下鉄
    // 配列が空のときは「発表なし=平常」とみなす(ODPTは異常がないと項目を返さない場合があるため。要・実データで確認)
    const OPS = { MIR: ['tx'], YokohamaMunicipal: ['yokosub-blue', 'yokosub-green'], TamaMonorail: ['tama-mono'] };
    for (const [op, ids] of Object.entries(OPS)) {
      try {
        const arr = await getJson(`https://api.odpt.org/api/v4/odpt:TrainInformation?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${process.env.ODPT_TOKEN}`);
        console.log(`ODPT ${op}: ${arr.length} item(s)`);
        const seen = new Set();
        for (const it of arr) {
          const ja = it['odpt:trainInformationText']?.ja || '', en = it['odpt:trainInformationText']?.en || '';
          const st = it['odpt:trainInformationStatus']?.ja || '', rw = String(it['odpt:railway'] || '');
          const hit = ids.filter(id => ids.length === 1 || rw.includes(id.endsWith('blue') ? 'Blue' : 'Green') || !/Blue|Green/.test(rw));
          const rg = it['odpt:trainInformationRange'] || it['odpt:trainInformationArea'];
          const r = typeof rg === 'string' ? rg : (rg?.ja || '');
          for (const id of hit) { result.lines[id] = { s: st || ja ? classify(st + ja) : 'normal', t: ja, te: en, ...(r ? { r } : {}) }; seen.add(id); }
        }
        for (const id of ids) if (!seen.has(id)) result.lines[id] = { s: 'normal', t: '', te: '' };
      } catch (e) { console.warn(`odpt ${op} failed:`, e.message); }
    }
    // キー不要の公開エンドポイント(都営など)。標準APIに無い路線だけ補う
    try {
      const pub = await getJson('https://api-public.odpt.org/api/v4/odpt:TrainInformation.json');
      const have = new Set(info.map(i => i['odpt:railway']));
      const add = pub.filter(i => i['odpt:railway'] && !have.has(i['odpt:railway']));
      console.log(`ODPT public: ${pub.length} item(s), ${add.length} added:`, add.map(i => i['odpt:railway']).join(' '));
      info.push(...add);
    } catch (e) { console.warn('odpt public failed:', e.message); }
    console.log('ODPT railways:', [...new Set(info.map(i => i['odpt:railway']))].join(' '));
    for (const it of info) {
      if (!globalThis.__odptDumped) { globalThis.__odptDumped = 1; console.log('ODPT item keys:', Object.keys(it).join(',')); }
      const l = LINES.find(x => x.odpt && x.odpt === it['odpt:railway']) || (it['odpt:operator'] === 'odpt.Operator:TWR' ? LINES.find(x => x.id === 'rinkai') : null);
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

// JR東日本: ODPTチャレンジ枠の列車ロケーション(odpt:Train)。列車ごとの遅れ秒数から路線の遅延を判定する
const JR_MAP = {
  Yamanote: 'jr-yamanote', KeihinTohokuNegishi: 'jr-keihin-tohoku', SaikyoKawagoe: 'jr-saikyo', Kawagoe: 'jr-saikyo',
  ChuoRapid: 'jr-chuo-rapid', ChuoSobuLocal: 'jr-chuo-sobu', SobuRapid: 'jr-sobu-rapid', JobanRapid: 'jr-joban-rapid',
  JobanLocal: 'jr-joban-local', ShonanShinjuku: 'jr-shonan-shinjuku', Takasaki: 'jr-takasaki', Utsunomiya: 'jr-utsunomiya',
  Tokaido: 'jr-tokaido', Yokosuka: 'jr-yokosuka', Nambu: 'jr-nambu', Yokohama: 'jr-yokohama', Keiyo: 'jr-keiyo',
  Musashino: 'jr-musashino', Ome: 'jr-ome', Itsukaichi: 'jr-itsukaichi', Hachiko: 'jr-hachiko', Tsurumi: 'jr-tsurumi', Sagami: 'jr-sagami',
};
const jrKey = process.env.ODPT_CHALLENGE_TOKEN;
const jrStat = {};   // 路線ごとの 運転中本数/遅れ本数/最大遅れ分
if (jrKey) {
  try {
    const trains = await getJson(`https://api-challenge.odpt.org/api/v4/odpt:Train?odpt:operator=odpt.Operator:JR-East&acl:consumerKey=${jrKey}`);
    const by = {};
    for (const x of trains) {
      const id = JR_MAP[(x['odpt:railway'] || '').split('.').pop()]; if (!id) continue;
      const o = (by[id] ||= { n: 0, late: 0, max: 0 }); o.n++;
      const d = x['odpt:delay'] || 0; if (d >= 300) o.late++; o.max = Math.max(o.max, d);
    }
    for (const [k, o] of Object.entries(by)) jrStat[k] = { run: o.n, late: o.late, mx: Math.round(o.max / 60) };
    if (trains.length >= 50) {
      for (const id of new Set(Object.values(JR_MAP))) {
        if (result.lines[id] && result.lines[id].s !== 'normal') continue;
        const o = by[id]; if (!o) continue;
        const late = o.late >= 2 || (o.late >= 1 && o.late / o.n >= 0.25);
        const mins = Math.round(o.max / 60);
        result.lines[id] = late
          ? { s: 'delay', t: `${o.late}本の列車に遅れが出ています(最大約${mins}分)。`, te: `${o.late} trains are delayed (up to about ${mins} min).`, u: 1 }
          : { s: 'normal', t: '現在、平常どおり運転しています。', te: 'Operating normally.' };
      }
      result.sources.push('odpt-challenge');
      result.ok = true;
    }
  } catch (e) { console.warn('odpt-challenge failed:', e.message); }
}

// チャレンジ枠の運行情報(odpt:TrainInformation): JR東日本・東急・京急・京王・東武・西武など。原因/区間/状態の項目あり
const INFO_MAP = {
  Kameido: 'tobu-kameido', Isesaki: 'tobu-isesaki', TobuSkytree: 'tobu-isesaki', Sano: 'tobu-sano', Daishi: 'tobu-daishi', Utsunomiya: 'tobu-utsunomiya',
  Koizumi: 'tobu-koizumi', KoizumiBranch: 'tobu-koizumi', Nikko: 'tobu-nikko', Tojo: 'tobu-tojo', TobuUrbanPark: 'tobu-noda', Kiryu: 'tobu-kiryu',
  Ogose: 'tobu-ogose', Kinugawa: 'tobu-kinugawa',
  Toyoko: 'tokyu-toyoko', Meguro: 'tokyu-meguro', TokyuShinYokohama: 'tokyu-shinyokohama', DenEnToshi: 'tokyu-denentoshi', Oimachi: 'tokyu-oimachi',
  Ikegami: 'tokyu-ikegami', TokyuTamagawa: 'tokyu-tamagawa', Setagaya: 'tokyu-setagaya', Kodomonokuni: 'tokyu-kodomonokuni',
  Keio: 'keio-main', KeioNew: 'keio-new', Inokashira: 'keio-inokashira', Sagamihara: 'keio-sagamihara', Keibajo: 'keio-keibajo', Dobutsuen: 'keio-dobutsuen', Takao: 'keio-takao',
};
const jrId = suf => JR_MAP[suf];
const planned = t => /\d{1,2}月\d{1,2}日/.test(t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248))) && !/\d{1,2}時\d{1,2}分頃/.test(t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)));
if (jrKey) {
  try {
    const info = await getJson(`https://api-challenge.odpt.org/api/v4/odpt:TrainInformation?acl:consumerKey=${jrKey}`);
    const put = (id, it) => {
      const ja = it['odpt:trainInformationText']?.ja || '', en = it['odpt:trainInformationText']?.en || '';
      const cause = it['odpt:trainInformationCause']?.ja || '', rg = it['odpt:trainInformationRange']?.ja || it['odpt:trainInformationRange'] || '';
      const st = it['odpt:trainInformationStatus']?.ja || '';
      let s = classify(st + ' ' + ja);
      if (s !== 'normal' && planned(ja)) s = 'other';
      const prevL = result.lines[id];
      if (prevL && prevL.s !== 'normal' && s === 'normal') return;
      result.lines[id] = { s, t: ja, te: en, ...(cause ? { c: cause } : {}), ...(typeof rg === 'string' && rg ? { r: rg } : {}) };
    };
    const byOp = {};
    for (const it of info) (byOp[it['odpt:operator']] ||= []).push(it);
    for (const [op, arr] of Object.entries(byOp)) {
      const opn = op.split(':')[1];
      for (const it of arr) {
        const suf = (it['odpt:railway'] || '').split('.').pop();
        if (opn === 'jre-is') { const id = jrId(suf); if (id) put(id, it); continue; }
        if (INFO_MAP[suf]) { put(INFO_MAP[suf], it); continue; }
        // 会社単位の情報(路線指定なし): 文中の路線名で振り分け、無ければ会社の全路線へ
        const ja = it['odpt:trainInformationText']?.ja || '';
        const co = { Keikyu: 'keikyu', Seibu: 'seibu' }[opn]; if (!co) continue;
        const ls = LINES.filter(l => l.co === co);
        const hit = ls.filter(l => ja.includes(l.ja.replace(/線.*$/, '線')) && l.ja.length > 2);
        for (const l of (classify(ja) === 'normal' ? ls : hit)) put(l.id, it);
      }
    }
    for (const [id, o] of Object.entries(jrStat)) { const r = result.lines[id]; if (r && r.s !== 'normal' && o.late > 0) { r.n = o.late; r.run = o.run; r.mx = o.mx; } }
    result.sources.push('odpt-info');
    result.ok = true;
  } catch (e) { console.warn('odpt-info failed:', e.message); }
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
