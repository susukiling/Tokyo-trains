// 経路検索の回帰チェック(Claudeレビュー P1 / P3環状線バグ)。
//
// 使い方: node scripts/check-route.mjs [--out <スクリーンショット出力先>]
//   Chrome/Chromium が必要(CHROME_BIN で指定可)。公開データ(dataブランチ)を
//   raw.githubusercontent.com から取得して使う。時刻は平日12:00(JST)に固定する。
//   全チェック通過で終了コード0、失敗があれば1。
//
// 確認内容:
//   1. Node側: route.js の search() 結果が始点・終点・区間連続性を満たすか
//      (routeContinuity があればそれで検査。無ければ失敗として報告)
//   2. ブラウザ側: 既知の再現例を実UIで検索し、例外・徒歩なしジャンプ・
//      山手線の誤った次発(18:25等)と順位崩れが無いか
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx >= 0 ? process.argv[outIdx + 1] : '/tmp/tokyo-trains-route-check';
const DATA = 'https://raw.githubusercontent.com/susukiling/Tokyo-trains/data/';
let failures = 0;
const report = (ok, label, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
};

// ---------- 1. Node側: 連続性検査 ----------
const fetchJson = async name => { const r = await fetch(DATA + name); if (!r.ok) throw new Error(name + ' ' + r.status); return r.json(); };
try {
  const route = await import(path.join(ROOT, 'js/route.js'));
  if (typeof route.routeContinuity !== 'function') {
    report(false, 'routeContinuity が route.js にある', '未実装(候補の連続性検査ができない)');
  } else {
    const [net, walking] = await Promise.all([fetchJson('network.json'), fetchJson('walking.json')]);
    const ix = route.indexNet(net, walking);
    const pairs = [['大手町', '舞浜'], ['大手町', '新宿'], ['東京', '日本橋'], ['新宿', '高尾'],
      ['川崎', '町田'], ['渋谷', '品川'], ['品川', '渋谷'], ['東京', '新宿'], ['幕張本郷', '京成幕張本郷']];
    // 決定的な擬似乱数で広めに当てる(同じ組で毎回同じ結果になる)
    let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let i = 0; i < 120; i++) {
      const a = ix.names[Math.floor(rnd() * ix.names.length)], b = ix.names[Math.floor(rnd() * ix.names.length)];
      if (a !== b) pairs.push([a, b]);
    }
    let bad = 0, none = 0;
    for (const [a, b] of pairs) {
      const r = route.search(ix, a, b, { transfer: 6 });
      if (!r) { none++; continue; }
      const v = route.routeContinuity(r, a, b);
      if (!v.ok) { bad++; if (bad <= 5) console.log(`  連続性NG ${a}→${b}: ${v.problems.join(' / ')}`); }
    }
    report(bad === 0, `search()結果の連続性(${pairs.length}組、経路なし${none}組)`, bad ? `${bad}組NG` : '');
    // わざと壊した候補を検出できるか(検査自体の検出力)
    const broken = { segs: [
      { line: 'keio-main', from: '新宿', to: '京王八王子', stops: 20, stations: ['新宿', '京王八王子'] },
      { line: 'jr-chuo-rapid', from: '八王子', to: '高尾', stops: 4, stations: ['八王子', '高尾'] },
    ], walkAfter: null };
    // Claudeレビュー P2: 支線・直通境界・全角半角
    const segStr = r => r ? r.segs.map(x => `${x.line}:${x.from}→${x.to}`).join('|') : 'null';
    const p2 = [
      ['中野坂上', '方南町', r => !!r && r.segs.at(-1).to === '方南町'],
      ['都庁前', '六本木', r => !!r && r.stops <= 6],
      ['押上', '曳舟', r => !!r && r.stops === 1],
      ['上野', '空港第２ビル', r => !!r],
      ['羽田空港第1・第2ターミナル', '品川', r => !!r],
    ];
    for (const [a, b, ok] of p2) { const r = route.search(ix, a, b, { transfer: 6 }); report(ok(r), `P2 ${a}→${b}`, segStr(r)); }
    report(!route.routeContinuity(broken, '新宿', '高尾').ok, '徒歩なしジャンプ候補を検出できる');
    const walked = structuredClone(broken);
    walked.segs[1].walkBefore = { from: '京王八王子', to: '八王子', mins: 5, meters: 350, wcMins: 8 };
    report(route.routeContinuity(walked, '新宿', '高尾').ok, '徒歩連絡付き候補は通る');
  }
} catch (e) { report(false, 'Node側チェック実行', String(e.message || e)); }

// ---------- 2. ブラウザ側: 実UIで再現例 ----------
async function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome-headless-shell']) {
    const p = await new Promise(r => { const x = spawn('which', [c]); let o = ''; x.stdout.on('data', d => o += d); x.on('close', () => r(o.trim())); x.on('error', () => r('')); });
    if (p) return p;
  }
  const base = path.join(homedir(), 'workspace/tools/browsers2/chrome-headless-shell');
  try { for (const v of await readdir(base)) { const p = path.join(base, v, 'chrome-headless-shell-linux64/chrome-headless-shell'); if (existsSync(p)) return p; } } catch {}
  return null;
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) throw 0;
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;
const chromeBin = await findChrome();
if (!chromeBin) { console.error('Chrome/Chromium が見つかりません'); process.exit(2); }
const profile = await mkdtemp(path.join(tmpdir(), 'tt-route-check-'));
const chrome = spawn(chromeBin, ['--headless=new', '--no-sandbox', '--disable-gpu', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
let port = 0;
for (let i = 0; i < 100 && !port; i++) {
  try { port = Number((await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); } catch { await new Promise(r => setTimeout(r, 100)); }
}
if (!port) { console.error('Chrome の起動に失敗しました'); chrome.kill(); process.exit(2); }
const targets = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(targets.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.addEventListener('open', r, { once: true }));
let seq = 0; const pending = new Map(); const jsErrors = [];
ws.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  if (m.method === 'Fetch.requestPaused') fulfillData(m.params);
  if (m.method === 'Runtime.exceptionThrown') jsErrors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || 'exception');
});
const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => {
  const m = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'evaluate error');
  return m.result?.result?.value;
};
const dataCache = new Map();
async function fulfillData({ requestId, request }) {
  try {
    const url = request.url.split('?')[0];
    if (!dataCache.has(url)) { const r = await fetch(url); dataCache.set(url, r.ok ? Buffer.from(await r.arrayBuffer()) : null); }
    const body = dataCache.get(url); if (!body) throw 0;
    await cdp('Fetch.fulfillRequest', { requestId, responseCode: 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }, { name: 'access-control-allow-origin', value: '*' }],
      body: body.toString('base64') });
  } catch { await cdp('Fetch.continueRequest', { requestId }).catch(() => {}); }
}
await mkdir(OUT, { recursive: true });
await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Fetch.enable', { patterns: [{ urlPattern: '*raw.githubusercontent.com*' }] });
await cdp('Emulation.setTimezoneOverride', { timezoneId: 'Asia/Tokyo' });
await cdp('Emulation.setDeviceMetricsOverride', { width: 900, height: 1180, deviceScaleFactor: 1, mobile: false });
// 平日(2027-01-13 水)12:00 JST に固定。山手線の次発バグは昼に顕著に出る
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `
  try { localStorage.setItem('tutorialDone','true'); localStorage.setItem('lang','"ja"'); localStorage.removeItem('rtOpt'); } catch(e) {}
  const RealDate = Date, FIXED = Date.UTC(2027, 0, 13, 3, 0, 0);
  class FakeDate extends RealDate { constructor(...a) { super(...(a.length ? a : [FIXED])); } static now() { return FIXED; } }
  window.Date = FakeDate;` });
await cdp('Page.navigate', { url: BASE });
await new Promise(r => setTimeout(r, 2000));
await ev(`document.querySelector('[data-view="route"]')?.click()`);
await new Promise(r => setTimeout(r, 1000));

const shot = async name => {
  const m = await cdp('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(OUT, name + '.png'), Buffer.from(m.result.data, 'base64'));
};
// 検索して候補カードのテキスト一覧を返す。候補が出なければ空配列
async function searchUI(from, to) {
  const before = jsErrors.length;
  await ev(`(() => { const f = document.querySelector('#rtFrom'), t = document.querySelector('#rtTo');
    if (f) f.value = ${JSON.stringify(from)}; if (t) t.value = ${JSON.stringify(to)};
    document.querySelector('[data-rgo]')?.click(); })()`);
  let cards = [];
  for (let i = 0; i < 60; i++) {
    await new Promise(r => setTimeout(r, 500));
    cards = await ev(`[...document.querySelectorAll('#rtOut .rtcand')].map(c => c.innerText.replace(/\\s+/g, ' ').trim())`);
    if (cards.length) break;
  }
  await new Promise(r => setTimeout(r, 800)); // 時刻表読み込み後の再描画を待つ
  cards = await ev(`[...document.querySelectorAll('#rtOut .rtcand')].map(c => c.innerText.replace(/\\s+/g, ' ').trim())`);
  return { cards, errors: jsErrors.slice(before) };
}

// P1: 例外で結果が出なかった組
for (const [a, b] of [['大手町', '舞浜'], ['大手町', '新宿'], ['東京', '日本橋']]) {
  const { cards, errors } = await searchUI(a, b);
  console.log(`  ${a}→${b}: 候補${cards.length}件 ${cards[0] ? '/ 先頭: ' + cards[0].slice(0, 90) : ''}`);
  report(cards.length > 0 && errors.length === 0, `P1 ${a}→${b} が例外なく表示される`,
    errors.length ? errors[0].slice(0, 120) : cards.length ? '' : '候補なし');
  await shot(`p1-${a}-${b}`);
}
// P1: 徒歩なしジャンプ候補
for (const [a, b, x, y] of [['新宿', '高尾', '京王八王子', '八王子'], ['川崎', '町田', '京急鶴見', '鶴見']]) {
  const { cards, errors } = await searchUI(a, b);
  const jump = cards.filter(c => c.includes(x) && new RegExp(`(^|[^王急])${y}`).test(c.replace(x, '')) && !c.includes('徒歩'));
  console.log(`  ${a}→${b}: 候補${cards.length}件`);
  cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 130)}`));
  report(cards.length > 0 && jump.length === 0 && errors.length === 0, `P1 ${a}→${b} に徒歩なしジャンプ(${x}→${y})が無い`,
    jump.length ? jump[0].slice(0, 130) : '');
  await shot(`p1-${a}-${b}`);
}
// P3: 山手線の次発と順位(平日12:00固定)
for (const [a, b] of [['渋谷', '品川'], ['品川', '渋谷']]) {
  const { cards, errors } = await searchUI(a, b);
  console.log(`  ${a}→${b}: 候補${cards.length}件`);
  cards.forEach((c, i) => console.log(`    ${i + 1}. ${c.slice(0, 130)}`));
  // 山手線直通候補(チップが「出発駅 › JY 山手線 › 到着駅」)。環状線は内回り/外回りを
  // 時刻表データで区別できないため、発時刻を出さず「目安」になるのが正しい
  const yama = cards.findIndex(c => c.includes(`${a} › JY 山手線 › ${b}`));
  const yamaCard = yama >= 0 ? cards[yama] : '';
  report(yama >= 0 && !/\d{1,2}:\d\d発/.test(yamaCard) && errors.length === 0,
    `P3 ${a}→${b} 山手線直通に誤った次発が出ていない`, yamaCard.slice(0, 130) || '山手線直通候補なし');
  report(yama >= 0 && yama < cards.length - 1, `P3 ${a}→${b} 山手線直通が最下位に落ちていない`,
    yama >= 0 ? `${yama + 1}位/${cards.length}件` : '山手線直通候補なし');
  await shot(`p3-${a}-${b}`);
}
report(jsErrors.length === 0, 'JS例外なし(全体)', jsErrors.slice(0, 3).join(' / ').slice(0, 200));
console.log(`\nスクリーンショット: ${OUT}`);
console.log(failures ? `結果: ${failures}件 FAIL` : '結果: 全項目 PASS');
chrome.kill(); server.close();
process.exit(failures ? 1 : 0);
