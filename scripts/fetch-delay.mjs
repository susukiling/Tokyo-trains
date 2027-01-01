// 遅延情報を取得して data/delay.json に書き出す。GitHub Actionsから5分おきに実行。
//  1) 有志の鉄道遅延情報JSON (tetsudo.rti-giken.jp) … 遅延中の路線一覧
//  2) ODPT (公共交通オープンデータセンター) … 東京メトロ・都営など。環境変数 ODPT_TOKEN があれば使う
// どちらも非公式/外部サービスです。利用規約を確認のうえ、負荷をかけないよう5分以上の間隔で使ってください。
import { readFile, writeFile } from 'node:fs/promises';
import { LINES, COMPANIES } from '../js/lines.js';
import { JR_MAP, INFO_MAP } from './maps.mjs';

const OUT = new URL('../data/delay.json', import.meta.url);
// 路線の両端駅(network.json)。区間見合わせが端から端までなら全線見合わせと
// 判定するために classify へ渡す。読めなければ両端不明として従来判定のまま。
let NET = {}; try { NET = JSON.parse(await readFile(new URL('../data/network.json', import.meta.url), 'utf8')); } catch {}
const endsOf = id => { const L = NET.lines?.[id]; return L && L.length > 1 && L[0] !== L[L.length - 1] ? [L[0], L[L.length - 1]] : null; };
const RTI_URL = 'https://tetsudo.rti-giken.jp/free/delay.json';

const classify = (text = '', ends = null) => {
  text = text.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248));
  // 「強風が見込まれることから、遅れや運休等が発生する可能性があります」のような
  // 将来の可能性だけを伝えるお知らせ文は、現在の運休・遅延ではない。
  // 現在進行の表現(〜ています等)や状態欄「運転見合わせ」を含む文は残し、
  // 可能性だけの文を判定対象から外す(残りが無ければ下で other=お知らせになる)。
  text = text.split(/(?<=。)/).filter(s =>
    !/(可能性|場合が?あります|場合もございます|おそれがあります|恐れがあります|予想されます|見込まれます|発生する見込み)/.test(s)
    || /(ています|ております|でています|中です)/.test(s)
    || /^\s*(一部)?運転見合わせ/.test(s)).join('');
  const partial = /一部|ライナー|直通[^。]*中止/.test(text);
  const full = /全線|終日/.test(text);
  // 一部見合わせ(区間だけ止まって他は運行中)は全線見合わせと区別する。
  // 状態欄の「一部見合わせ」や「一部区間」「区間見合わせ」、区間指定(○○〜○○間で見合わせ)、
  // 方向指定(○○駅以北の〜列車で見合わせ)が根拠。
  // 「全線で見合わせ」と明記されたものは除く。一部運休・一部中止は従来どおり delay のまま。
  // 区間が路線の端から端まで(endsと一致)なら、区間指定でも全線見合わせ
  // (2027-01-01 高崎線「東京〜高崎駅間で見合わせ」が一部表示だった)。
  // 両端が分からない場合は従来どおり一部扱いのまま(誤って全線にしない)。
  const segMatches = [...text.matchAll(/([^\s、。・]{1,24})[〜～]([^\s、。・]{1,24})間[^。]{0,16}(見合わせ|不通)/g)];
  const normSt = s => s.replace(/駅$/, '').replace(/^.*線/, '');
  const isFullSeg = m => !!ends && [normSt(m[1]), normSt(m[2])].sort().join() === [...ends].sort().join();
  const fullSeg = segMatches.some(isFullSeg);
  const partialSeg = segMatches.some(m => !isFullSeg(m));
  const partialSusp = /(見合わせ|不通)/.test(text)
    && !/全線[^。]{0,12}(見合わせ|不通)|終日[^。]{0,12}見合わせ/.test(text)
    && (/一部見合わせ|一部区間|区間見合わせ|一部線区|上下線の一部/.test(text)
      || partialSeg
      // 「新宿駅以北の高崎線・宇都宮線の列車で運転を見合わせ」は新宿以南が
      // 止まっているとは言っていないので一部(2027-01-01 湘南新宿ライン)。
      || /(以北|以南|以東|以西)[^。]{0,24}(見合わせ|不通)/.test(text));
  // 一部列車だけの運休は全線見合わせではない。状態欄に「運転見合わせ」が
  // 付いて連結されても partial に落とす。ただし全線の見合わせ・運休が
  // 明記されていればそちらを優先する。
  // 振替区間の列挙「東武線全線（運転見合わせ区間をのぞく）」は全線見合わせではない。
  const fullSusp = /全線[^。]{0,12}(見合わせ|不通|運休)|終日[^。]{0,12}(見合わせ|運休)/
    .test(text.replace(/全線[（(][^）)]*(?:のぞく|除く)[^）)]*[）)]/g, ''));
  // 東武式の「以下の列車を運休いたします。(列車名)」は運休が列車名より先に
  // 来るため、逆順のパターンも限定運休として拾う。
  // 特定列車だけの中止(「S-TRAIN4・5号の運転を中止しています」等)も限定運休。
  // 路線自体は走っているのに「運転見合わせ」にしない(2027-01-01 副都心線)。
  const limitedSusp = (/(一部列車|一部の列車|快速列車|特急列車|ライナー|特定列車)[^。]{0,24}(運休|運転(?:を)?中止|見合わせ)/.test(text)
      || /以下の列車[^。]{0,16}(運休|運転(?:を)?中止)/.test(text)
      || /(?:S[-\s]?TRAIN|Sトレイン|[^、。\s]{1,16}[0-9]+号(?!線))[^。]{0,24}(運休|運転(?:を)?中止|運転見合わせ|見合わせ)/.test(text)) && !fullSusp;
  // 直通を取りやめているだけなら、その路線自体は走っているので
  // 一部運転見合わせとは分け、新ステータス through(直通運転中止)にする。
  // 例:「宇都宮〜宝積寺間で烏山線との直通列車が運休」
  const throughSusp = /(直通列車|直通運転)[^。]{0,24}(運休|運転中止|中止|取りやめ|見合わせ)|直通[^。]{0,12}(中止|取りやめ)/
      .test(text) && !fullSusp;
  // 直通中止の文以外に、路線自体の見合わせ・不通の根拠があるか。
  // 先頭の状態欄(「運転見合わせ」等の連結)だけでは根拠にしない。
  const body = text.replace(/^(一部運転見合わせ|運転見合わせ|一部見合わせ|遅延|平常運転|運転再開|お知らせ)[\s:：]*/, '');
  const realSusp = body.split(/[。；;、]/).some(c => /(見合わせ|不通)/.test(c)
    && !/直通/.test(c)
    && !/(ていましたが|ていた|ましたが|は解消|が解消|は収束|は回復|は終了|が終了|はありません|はございません|はない)/.test(c));
  const throughOnly = throughSusp && !limitedSusp && !realSusp;
  const susp = throughOnly && !fullSeg ? 'through' : (partialSusp || limitedSusp) && !fullSeg ? 'partial' : 'suspended';
  // 直通中止と遅延が併記されたら、自路線の列車に影響する遅延を優先して
  // 表示する(直通中止の内容は本文に残る)。severity: suspended > partial
  // > delay > through > resumed > other > normal。
  const delayActive = /(?:遅れ|遅延)(?:が|も)?(?:出ています|でています|出ております|でております|発生しています|あります|残っています|続いています|生じています)|(?:遅れ|遅延)して(?:います|おります|おり)|遅れて(?:います|おります|おり)|ダイヤ(?:が|に)?乱れて(?:います|おります|おり)|ダイヤに乱れがあります|ダイヤ乱れ|(?:遅延|遅れ)中/.test(text);
  const suspOrDelay = susp === 'through' && delayActive ? 'delay' : susp;
  const lastMatch = pattern => {
    let last = null;
    for (const m of text.matchAll(new RegExp(pattern.source, 'g'))) last = m;
    return last;
  };
  // 完了した再開だけを拾う(「再開見込み」「再開予定」「再開は未定」は含めない)。
  // 状態欄の「運転見合わせ」と本文の「見合わせていましたが…再開しました」が
  // 連結されて渡るため、過去の見合わせより完了した再開を優先する必要がある。
  const resumed = lastMatch(/(?:運転|運行)(?:を|が)?再開(?:しました|いたしました|しています|しております|し(?=[、。，]|$)|した(?=ため|こと|後|ので))|再開(?:しました|いたしました|しています|しております)|(?:運転|運行)再開(?!見込|予定|時刻|は未定|の見込)/);
  // 平常に戻ったと読める表現だけを normal の根拠にする。
  // 単に運転を再開しただけでは、遅れやダイヤの乱れが残っている可能性があるため resumed に分ける。
  const restored = lastMatch(/(?:平常|通常)(?:どおり|通り)?(?:運転|ダイヤ)?(?:に|へ)?(?:戻りました|戻っています|戻っております|復旧しました|復旧しています|回復しました|回復しています|となりました|になっています)|(?:平常|通常)(?:どおり|通り)?(?:運転|ダイヤ)(?:を)?(?:しています|しております)|(?:遅延|遅れ|ダイヤの乱れ|ダイヤ乱れ)(?:は|が|も)?(?:解消|収束|回復|終了)(?:しました|いたしました|しています|しております)|(?:遅延|遅れ)ていましたが[^。]*(?:解消しました|収束しました|回復しました|平常|通常)/);
  // 見合わせ/運休の解消や運転復旧は「再開」ではあっても、平常運転の保証ではない。
  const suspensionResolved = lastMatch(/(?:運転|運行)(?:が|は)?復旧(?:しました|いたしました|しています|しております)|(?:見合わせ|運休)(?:は|が|も)?(?:解消|収束|回復|終了)(?:しました|いたしました|しています|しております)|(?:見合わせ|運休)ていましたが[^。]*(?:運転しています|運転しております)/);
  const currentDelay = lastMatch(/(?:遅れ|遅延)(?:が|も)?(?:出ています|でています|出ております|でております|発生しています|あります|残っています|続いています|生じています)|(?:遅れ|遅延)して(?:います|おります|おり)|遅れて(?:います|おります|おり)|ダイヤ(?:が|に)?乱れて(?:います|おります|おり)|ダイヤに乱れがあります|ダイヤ乱れ|ダイヤが乱れ(?!ていましたが|ていた)|(?:遅延|遅れ)中/);
  const currentSuspended = lastMatch(/見合わせ(?:ています|ております|ており|中)|不通(?:です|となっています|となっております|となっており|のため)|運転(?:を)?中止(?:しています|しております|中)|運休(?:しています|しております|中)/);
  const recovered = [resumed, restored, suspensionResolved].filter(Boolean).sort((a, b) => b.index - a.index)[0];
  if (recovered) {
    const recoveredEnd = recovered.index + recovered[0].length;
    const after = text.slice(recoveredEnd);
    let suspendedAfter = false, delayAfter = false, throughAfter = false;
    // 再開後に改めて現在進行の見合わせ等が書かれていれば、そちらを優先する。
    // 一部運休は delay、直通中止だけなら through。
    if (currentSuspended && currentSuspended.index > recovered.index) {
      const before = text.slice(recoveredEnd, currentSuspended.index);
      const phrase = text.slice(currentSuspended.index, currentSuspended.index + 20);
      if (/見合わせ|不通/.test(phrase) && !/直通/.test(before)) suspendedAfter = true;
      else if (/直通/.test(before) && !/一部|ライナー|全線|終日/.test(before)) throughAfter = true;
      else if (/一部|ライナー|直通/.test(before) && !/全線|終日/.test(before)) delayAfter = true;
      else suspendedAfter = true;
    }
    for (const clause of after.split(/[。；;]/)) {
      if (!clause) continue;
      const pastOrResolved = /(ていましたが|ていた|ましたが|は解消|が解消|は収束|が収束|は回復|が回復|は終了|が終了|はありません|はございません|はない)/.test(clause);
      if (!pastOrResolved && /見合わせ|不通/.test(clause) && !(/直通/.test(clause) && throughOnly)) suspendedAfter = true;
      else if (!pastOrResolved && /(運休|運転(?:を)?中止|直通[^。]*中止|直通[^。]*取りやめ)/.test(clause)) {
        if (/直通/.test(clause) && !/一部|ライナー|全線|終日/.test(clause)) throughAfter = true;
        else if (/一部|ライナー|直通/.test(clause) && !/全線|終日/.test(clause)) delayAfter = true;
        else suspendedAfter = true;
      }
      if (!pastOrResolved && /(遅延|遅れ|ダイヤ(?:が|に)?乱れ)/.test(clause)
        && !/(遅延|遅れ|乱れ)(は|が|も)?(ありません|ございません|ない|解消|収束|回復|終了)/.test(clause)) delayAfter = true;
    }
    if (suspendedAfter) return suspOrDelay;
    // 再開しても遅れが残る表現なら delay。平常復帰が遅れの後に書かれていれば解消済みとみなす。
    if (delayAfter || (currentDelay && !(restored && restored.index >= currentDelay.index))) return 'delay';
    if (throughAfter) return 'through';
    // normal は、平常復帰が最新の回復表現である場合か、再開後に遅延等がないと明記された場合だけ。
    const noIssueAfter = /(遅延|遅れ|乱れ|見合わせ|運休)(は|が)?(ありません|ございません|ない)/.test(after);
    if (noIssueAfter || (restored && restored.index >= (resumed?.index ?? -1) && restored.index >= (suspensionResolved?.index ?? -1))) return 'normal';
    return 'resumed';
  }
  if (/(遅延|遅れ|乱れ|見合わせ|運休)(は|が)?(ありません|ございません|ない)|平常どおり|平常通り|通常どおり|通常通り/.test(text) && !currentDelay && !currentSuspended) return 'normal';
  // 過去形だけで現在の状態が書かれていないものは、見合わせ/遅延と断定しない。
  // ただし「再開見込み/予定」が残るものは、まだ再開していないものとして下で判定する。
  const issueClauses = text.split(/[。；;]/).filter(c => /(見合わせ|不通|運休|運転(?:を)?中止|遅延|遅れ|ダイヤ(?:が|に)?乱れ)/.test(c));
  if (issueClauses.length && !currentDelay && !currentSuspended && !/再開(?:する)?(?:見込|予定|時刻)/.test(text)
    && issueClauses.every(c => /(ていましたが|ていた|ましたが|は解消|が解消|は収束|は回復|は終了|はありません|はございません)/.test(c))) return 'other';
  if (/再開(?:する)?(?:見込|予定|時刻)|再開は未定/.test(text) && /(見合わせ|不通|運休|運転(?:を)?中止)/.test(text)) return suspOrDelay;
  const activeClause = pattern => text.split(/[。；;、]/).some(c => pattern.test(c)
    && !/(ていましたが|ていた|ましたが|は解消|が解消|は収束|は回復|は終了|が終了|はありません|はございません|はない)/.test(c));
  if (activeClause(/見合わせ|不通/)) return suspOrDelay;
  if (throughOnly && activeClause(/運休|中止|取りやめ/)) return suspOrDelay;
  if (limitedSusp && activeClause(/運休|中止/)) return 'partial';
  if (activeClause(/運転中止|運転を中止/) && !partial) return 'suspended';
  if (activeClause(/運休/)) return limitedSusp ? 'partial' : (partial && !full ? 'delay' : 'suspended');
  if (partial && activeClause(/中止|取りやめ/)) return 'delay';
  if (/遅延|遅れ|ダイヤ乱れ|ダイヤが乱れ/.test(text)) return 'delay';
  if (/平常|通常/.test(text)) return 'normal';
  return 'other';
};
// 独立した取得を並列化する(逐次だと1分周期に収まらない)。
// 同時接続は6本まで。ODPTへの総リクエスト数は変えない。
async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); }
  }));
  return out;
}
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

if (process.env.ODPT_TOKEN) {
  try {
    const K = process.env.ODPT_TOKEN;
    const infoUrl = op => `https://api.odpt.org/api/v4/odpt:TrainInformation?${op ? `odpt:operator=odpt.Operator:${op}&` : ''}acl:consumerKey=${K}`;
    // 無指定・TWR・MIR・横浜市営・多摩モノ・都営は互いに独立なので並列に取る
    const OPS = { MIR: ['tx'], YokohamaMunicipal: ['yokosub-blue', 'yokosub-green'], TamaMonorail: ['tama-mono'] };
    const [info, twr, opArrs, toei] = await Promise.all([
      getJson(infoUrl()),
      getJson(infoUrl('TWR')).catch(e => { console.warn('twr failed:', e.message); return []; }),
      pool(Object.keys(OPS), 3, op => getJson(infoUrl(op)).catch(e => { console.warn(`odpt ${op} failed:`, e.message); return null; })),
      getJson(infoUrl('Toei')).catch(e => { console.warn('toei failed:', e.message); return []; }),
    ]);
    result.sources.push('odpt');
    info.push(...twr);
    // 追加のODPT運行情報(標準API・オペレーター指定): つくばエクスプレス(MIR)、横浜市営地下鉄
    // 配列が空のときは「発表なし=平常」とみなす(ODPTは異常がないと項目を返さない場合があるため。要・実データで確認)
    Object.entries(OPS).forEach(([op, ids], idx) => {
      const arr = opArrs[idx]; if (!arr) return;
      console.log(`ODPT ${op}: ${arr.length} item(s)`);
      const seen = new Set();
      for (const it of arr) {
        const ja = it['odpt:trainInformationText']?.ja || '', en = it['odpt:trainInformationText']?.en || '';
        const st = it['odpt:trainInformationStatus']?.ja || '', rw = String(it['odpt:railway'] || '');
        const hit = ids.filter(id => ids.length === 1 || rw.includes(id.endsWith('blue') ? 'Blue' : 'Green') || !/Blue|Green/.test(rw));
        const rg = it['odpt:trainInformationRange'] || it['odpt:trainInformationArea'];
        const r = typeof rg === 'string' ? rg : (rg?.ja || '');
        for (const id of hit) { result.lines[id] = { s: st || ja ? classify(st + ja, endsOf(id)) : 'normal', t: ja, te: en, ...(r ? { r } : {}) }; seen.add(id); }
      }
      for (const id of ids) if (!seen.has(id)) result.lines[id] = { s: 'normal', t: '', te: '' };
    });
    // 標準APIの無指定取得には日暮里・舎人ライナー等が含まれないため、都営はオペレーター指定でも取得して補う
    { const have = new Set(info.map(i => i['odpt:railway'])); info.push(...toei.filter(i => !have.has(i['odpt:railway']))); }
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
      const s = st || ja ? classify(st + ja, endsOf(l.id)) : 'normal';
      result.lines[l.id] = { s, t: ja, te: en, ...(r ? { r } : {}) };
    }
    result.ok = true;
  } catch (e) { console.warn('odpt failed:', e.message); }
}

// JR東日本: ODPTチャレンジ枠の列車ロケーション(odpt:Train)。列車ごとの遅れ秒数から路線の遅延を判定する
const jrKey = process.env.ODPT_CHALLENGE_TOKEN;
// 走行位置(路線図用): 路線ごとに [from駅, to駅(駅にいるときは空), 向き(+1/-1), 遅れ分, 列車番号]
const POS = {};
const addPos = (id, x) => {
  const nm = k => NET.sid?.[String(k || '').replace(/^odpt\.Station:/, '')] || null;
  const f = nm(x['odpt:fromStation']), t = nm(x['odpt:toStation']); if (!f) return;
  const d = typeof x['odpt:delay'] === 'number' ? Math.max(0, Math.round(x['odpt:delay'] / 60)) : null;
  (POS[id] ||= []).push({ f, t, rd: String(x['odpt:railDirection'] || '').split(':').pop(), d, n: String(x['odpt:trainNumber'] || '') });
};
function writePositions() {
  const out = {};
  for (const [id, arr] of Object.entries(POS)) {
    const L = NET.lines?.[id] || [], loop = (NET.loops || []).includes(id), votes = {};
    if (!loop) for (const p of arr) { if (!p.t) continue; const i = L.indexOf(p.f), j = L.indexOf(p.t); if (i < 0 || j < 0 || i === j) continue; ((votes[p.rd] ||= { 1: 0, '-1': 0 })[j > i ? 1 : -1])++; }
    const rds = [...new Set(arr.map(p => p.rd))].sort();
    const sign = rd => { if (loop) return /Inner/i.test(rd) ? 1 : -1; const v = votes[rd]; if (v && v[1] !== v['-1']) return v[1] > v['-1'] ? 1 : -1; return rds.indexOf(rd) === 0 ? 1 : -1; };
    out[id] = arr.map(p => [p.f, p.t || '', sign(p.rd), p.d, p.n]);
  }
  return out;
}
// チャレンジ枠の運行情報はJR列車位置と独立なので、先に取得を開始して後で受け取る
const challengeInfoP = jrKey
  ? getJson(`https://api-challenge.odpt.org/api/v4/odpt:TrainInformation?acl:consumerKey=${jrKey}`).catch(e => { console.warn('odpt-info failed:', e.message); return null; })
  : Promise.resolve(null);
const jrStat = {};   // 路線ごとの 運転中本数/遅れ本数/最大遅れ分
if (jrKey) {
  try {
    const trains = await getJson(`https://api-challenge.odpt.org/api/v4/odpt:Train?odpt:operator=odpt.Operator:JR-East&acl:consumerKey=${jrKey}`);
    const by = {};
    for (const x of trains) {
      const id = JR_MAP[(x['odpt:railway'] || '').split('.').pop()]; if (!id) continue;
      addPos(id, x);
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
          ? { s: 'delay', t: `${o.late}本の列車に遅れが出ています(最大約${mins}分)。`, te: `${o.late} trains are delayed (up to about ${mins} min).`, u: 1, src: 'estimated' }
          : { s: 'normal', t: '現在、平常どおり運転しています。', te: 'Operating normally.', src: 'estimated' };
      }
      result.sources.push('odpt-challenge');
      result.ok = true;
    }
  } catch (e) { console.warn('odpt-challenge failed:', e.message); }
}

// JR以外: 各社の列車ロケーション(odpt:Train)の遅れ秒数から、会社が発表していない遅延も判定する。
// どの会社が列車位置を公開しているかは実行ログ(「train-pos」行)に出す。公開していない会社・遅れ秒数がない会社は何もしない
const TRAIN_OPS = ['TokyoMetro', 'Toei', 'Tokyu', 'Keikyu', 'Keio', 'Tobu', 'Seibu', 'Odakyu', 'Sotetsu', 'Keisei', 'MIR', 'YokohamaMunicipal', 'TamaMonorail', 'TWR'];
const lineByRailway = rw => { const suf = (rw || '').split('.').pop(); return LINES.find(l => l.odpt === rw)?.id || INFO_MAP[suf] || INFO_MAP[(rw || '').split(':').pop()] || null; };
const posUsed = new Set();
// 診断用の全列車取得(odpt:Train 無指定×2)は毎分2回の大きなリクエストになるため廃止。
// 必要なときは TRAIN_POS_DIAG=1 で有効化できる。
if (process.env.TRAIN_POS_DIAG) {
for (const [key, base, nm] of [[process.env.ODPT_TOKEN, 'https://api.odpt.org', 'standard'], [jrKey, 'https://api-challenge.odpt.org', 'challenge']]) {
  if (!key) continue;
  try {
    const all = await getJson(`${base}/api/v4/odpt:Train?acl:consumerKey=${key}`, 40000);
    const c = {}; for (const x of all) { const o = String(x['odpt:operator'] || '?').split(':').pop(); (c[o] ||= { n: 0, d: 0 }).n++; if (typeof x['odpt:delay'] === 'number') c[o].d++; }
    console.log(`train-pos-all ${nm}: total=${all.length} ` + Object.entries(c).map(([o, v]) => `${o}=${v.n}(delay${v.d})`).join(' '));
  } catch (e) { console.warn(`train-pos-all ${nm} failed:`, e.message.slice(0, 120)); }
}
}
{
  // 14事業者×2API=28リクエストを逐次に取ると1分周期を超えるため、同時6本で並列取得し、
  // 処理順は従来どおり(標準API優先・posUsedで重複排除)にして結果を変えない。
  const jobs = [];
  for (const [key, base] of [[process.env.ODPT_TOKEN, 'https://api.odpt.org'], [jrKey, 'https://api-challenge.odpt.org']])
    if (key) for (const op of TRAIN_OPS) jobs.push({ key, base, op });
  const fetched = await pool(jobs, 6, async ({ key, base, op }) => {
    try { return await getJson(`${base}/api/v4/odpt:Train?odpt:operator=odpt.Operator:${op}&acl:consumerKey=${key}`); }
    catch (e) { console.warn(`train-pos ${op} failed:`, e.message.slice(0, 120)); return null; }
  });
  jobs.forEach(({ base, op }, idx) => {
    const trains = fetched[idx]; if (!trains) return;
    const withDelay = trains.filter(x => typeof x['odpt:delay'] === 'number').length;
    console.log(`train-pos ${base.includes('challenge') ? 'challenge' : 'standard'} ${op}: trains=${trains.length} withDelay=${withDelay}`);
    if (trains.length >= 3 && !posUsed.has(op)) for (const x of trains) { const id = lineByRailway(x['odpt:railway']); if (id) addPos(id, x); }
    if (trains.length < 3 || !withDelay || posUsed.has(op)) return;
    const by = {}, unmapped = new Set();
    for (const x of trains) {
      const rw = x['odpt:railway'] || '', id = lineByRailway(rw); if (!id) { unmapped.add(rw.split(':').pop()); continue; }
      const o = (by[id] ||= { n: 0, late: 0, max: 0 }); o.n++;
      const d = x['odpt:delay'] || 0; if (d >= 300) o.late++; o.max = Math.max(o.max, d);
    }
    if (unmapped.size) console.log(`train-pos ${op}: 路線に対応づけできない railway: ${[...unmapped].join(' ')}`);
    for (const [id, o] of Object.entries(by)) {
      if (result.lines[id] && result.lines[id].s !== 'normal') continue;
      const late = o.late >= 2 || (o.late >= 1 && o.late / o.n >= 0.25), mins = Math.round(o.max / 60);
      result.lines[id] = late
        ? { s: 'delay', t: `${o.late}本の列車に遅れが出ています(最大約${mins}分)。`, te: `${o.late} trains are delayed (up to about ${mins} min).`, u: 1, src: 'estimated' }
        : (result.lines[id] || { s: 'normal', t: '現在、平常どおり運転しています。', te: 'Operating normally.', src: 'estimated' });
    }
    posUsed.add(op); result.sources.push('odpt-train-' + op); result.ok = true;
  });
}

try { await writeFile(new URL('../data/trains.json', import.meta.url), JSON.stringify({ at: new Date().toISOString(), lines: writePositions() })); } catch (e) { console.warn('trains.json failed', e.message); }
// チャレンジ枠の運行情報(odpt:TrainInformation): JR東日本・東急・京急・京王・東武・西武など。原因/区間/状態の項目あり
const jrId = suf => JR_MAP[suf];
const planned = t => /\d{1,2}月\d{1,2}日/.test(t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248))) && !/\d{1,2}時\d{1,2}分頃/.test(t.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)));
if (jrKey) {
  try {
    const info = await challengeInfoP; if (!info) throw new Error('odpt-info unavailable');
    const put = (id, it) => {
      const ja = it['odpt:trainInformationText']?.ja || '', en = it['odpt:trainInformationText']?.en || '';
      const cause = it['odpt:trainInformationCause']?.ja || '', rg = it['odpt:trainInformationRange']?.ja || it['odpt:trainInformationRange'] || '';
      const st = it['odpt:trainInformationStatus']?.ja || '';
      let s = classify(st + ' ' + ja, endsOf(id));
      if (s !== 'normal' && planned(ja)) s = 'other';
      const prevL = result.lines[id];
      if (prevL && prevL.s !== 'normal' && s === 'normal') return;
      result.lines[id] = { s, t: ja, te: en, ...(cause ? { c: cause } : {}), ...(typeof rg === 'string' && rg ? { r: rg } : {}) };
    };
    const byOp = {};
    for (const it of info) (byOp[it['odpt:operator']] ||= []).push(it);
    // どの事業者の項目が実際に来ているか・捨てているかをログで判定できるようにする
    console.log('odpt-info operators:', Object.entries(byOp).map(([op, arr]) => `${op.split(':')[1]}=${arr.length}`).join(' '));
    for (const [op, arr] of Object.entries(byOp)) {
      const opn = op.split(':')[1];
      for (const it of arr) {
        const suf = (it['odpt:railway'] || '').split('.').pop();
        if (opn === 'jre-is') { const id = jrId(suf); if (id) put(id, it); continue; }
        if (INFO_MAP[suf]) { put(INFO_MAP[suf], it); continue; }
        // 会社単位の情報(路線指定なし): 文中の路線名で振り分け、無ければ会社の全路線へ
        const ja = it['odpt:trainInformationText']?.ja || '';
        const co = { Keikyu: 'keikyu', Seibu: 'seibu', Sotetsu: 'sotetsu', Odakyu: 'odakyu' }[opn];
        if (!co) { console.log(`odpt-info: 対応表に無く捨てた事業者 ${opn}`); continue; }
        const ls = LINES.filter(l => l.co === co && l.cov);
        const hit = ls.filter(l => ja.includes(l.ja.replace(/線.*$/, '線')) && l.ja.length > 2);
        const targets = classify(ja) === 'normal' ? ls : hit;
        if (!targets.length) console.log(`odpt-info: ${opn} 異常だが路線名で振り分け不可: ${ja.slice(0, 80)}`);
        for (const l of targets) put(l.id, it);
      }
    }
    for (const [id, o] of Object.entries(jrStat)) { const r = result.lines[id]; if (r && r.s !== 'normal' && o.late > 0) { r.n = o.late; r.run = o.run; r.mx = o.mx; } }
    result.sources.push('odpt-info');
    result.ok = true;
  } catch (e) { console.warn('odpt-info failed:', e.message); }
}

// 有志JSON(rti-giken): 公式運行情報が届かない路線(相鉄・小田急・京成など)だけを埋める補助。
// 公式データがある路線には一切触らない(公式優先)。取得は10分に1回以下に間引き、
// 間引き中・接続失敗時は前回結果(delay.jsonのrti欄)を保持する。30分を超えたら古いとして捨てる。
// 規約未確認のため USE_RTI=1 のときだけ有効。状態は路線名のみで区間・原因が無いため一律delay。
if (process.env.USE_RTI) {
  const now = Date.now();
  const prevRti = prev?.rti?.at && Array.isArray(prev.rti.ids) ? prev.rti : null;
  const ageMin = prevRti ? (now - Date.parse(prevRti.at)) / 60000 : Infinity;
  let rti = null;
  if (ageMin < 10) {
    rti = prevRti; // 10分間引き: 前回結果を使い続ける
  } else {
    try {
      const items = await getJson(RTI_URL, 8000);
      if (!Array.isArray(items)) throw new Error('unexpected response (not an array)');
      const ids = [];
      for (const it of items) {
        // 誤一致防止: 会社名必須・対応する路線がちょうど1つ・対象外(cov:false)でないこと
        const hits = it?.company && it?.name ? matchLine(it).filter(l => l.cov !== false) : [];
        if (hits.length !== 1) { result.unmatched.push(`rti:${it?.company || ''}/${it?.name || ''}`); continue; }
        if (!ids.includes(hits[0].id)) ids.push(hits[0].id);
      }
      rti = { at: new Date(now).toISOString(), ids };
      console.log(`rti-giken: fetched ${items.length} item(s), matched ${ids.length} line(s)`);
    } catch (e) {
      console.warn('rti-giken failed:', e.message);
      // 失敗時も試行時刻を記録し、10分間は再試行しない(毎分の失敗リクエストを防ぐ)。
      // 前回結果は30分まで保持し、それを超えたら捨てる。
      rti = { at: new Date(now).toISOString(), ids: ageMin <= 30 ? (prevRti?.ids || []) : [], failed: true };
    }
  }
  if (rti) {
    result.rti = rti;
    let filled = 0;
    for (const id of rti.ids) {
      if (result.lines[id]) continue; // 公式優先: 公式データがある路線は上書きしない
      result.lines[id] = { s: 'delay', t: '遅延が発生しているようです（有志情報）。詳しくは公式情報をご確認ください。', te: 'Delays reported (unofficial source). Please check official information.', src: 'volunteer' };
      filled++;
    }
    if (filled) result.sources.push('rti-giken');
    console.log(`rti-giken: filled ${filled} line(s) without official data (age ${Math.round((now - Date.parse(rti.at)) / 60000)}min)`);
  }
}

// 直通先補助情報(相鉄): 相鉄自体の運行情報が届かないため、直通先(東急・JR)の
// 公式発表文に「相鉄線内」「相鉄線直通」等の言及があれば相鉄各線へ補助表示する。
// 公式データがある路線には触らない(公式優先)。異常の言及だけを拾い、
// 言及が無いことを平常の証明にはしない(項目自体を作らない)。
{
  const sev = { suspended: 0, partial: 1, delay: 2, through: 3, resumed: 4, other: 5 };
  const sotetsu = LINES.filter(l => l.co === 'sotetsu' && l.cov !== false);
  let filled = 0;
  for (const [id, d] of Object.entries(result.lines)) {
    const srcLine = LINES.find(l => l.id === id);
    if (!srcLine || !['tokyu', 'jre'].includes(srcLine.co)) continue;
    if (!d.t || !(d.s in sev) || !/相鉄|相模鉄道/.test(d.t)) continue;
    // 文中に相鉄の路線名があればその路線だけ、無ければ直通対象の全線(厚木線除く)
    const named = sotetsu.filter(l => d.t.includes(l.ja) || (l.alt || []).some(a => d.t.includes(a)));
    for (const l of (named.length ? named : sotetsu)) {
      if (result.lines[l.id]) continue; // 公式優先
      const from = srcLine.co === 'tokyu' ? '東急' : 'JR東日本';
      result.lines[l.id] = { s: d.s, t: `直通先情報（${from}発表）: ${d.t}`, te: `Via through-service operator (${from === '東急' ? 'Tokyu' : 'JR East'}): ${d.te || d.t}`, src: 'through' };
      filled++;
    }
  }
  if (filled) { result.sources.push('through-sotetsu'); console.log(`through-sotetsu: filled ${filled} line(s) from Tokyu/JR notices`); }
}

// 出所を全路線に付与: official=公式発表 / estimated=列車位置からの独自判定 / volunteer=有志情報 / through=直通先情報
for (const d of Object.values(result.lines)) if (!d.src) d.src = d.u ? 'estimated' : 'official';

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
