// 公開前UIチェック: 主要ページをタブレット/スマホ幅で撮影し、
// 表示崩れ(候補ドロップダウンへの他要素の重なり・下部バーの固定外れ・
// ボタンにタップが届かない・横はみ出し・JS例外)を機械的に検出する。
//
// 使い方: node scripts/check-ui.mjs [--out <出力先ディレクトリ>]
//   Chrome/Chromium が必要。見つからない場合は CHROME_BIN=/path/to/chrome を指定。
//   スクリーンショットは既定で /tmp/tokyo-trains-ui-check/ に保存される。
//   全チェック通過で終了コード0、失敗があれば1。
//
// 公開前手順:
//   1. このスクリプトを実行し、全項目 PASS を確認する
//   2. 保存されたスクリーンショット(ホーム/運行情報/ルート検索候補表示中/
//      結果/設定 × タブレット900px/スマホ390px)を目視する
//   3. 失敗したら直して再実行。PASS でも目視で崩れていれば直す
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { tmpdir, homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx >= 0 ? process.argv[outIdx + 1] : '/tmp/tokyo-trains-ui-check';
const VIEWPORTS = [
  { name: 'tablet900', width: 900, height: 1180 },
  { name: 'phone390', width: 390, height: 844 },
];
let failures = 0;
const report = (ok, label, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
};

// ---------- Chrome を探す ----------
async function findChrome() {
  if (process.env.CHROME_BIN) return process.env.CHROME_BIN;
  const cands = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome-headless-shell'];
  for (const c of cands) {
    const p = await new Promise(r => { const x = spawn('which', [c]); let o = ''; x.stdout.on('data', d => o += d); x.on('close', () => r(o.trim())); x.on('error', () => r('')); });
    if (p) return p;
  }
  // この作業環境の置き場
  const base = path.join(homedir(), 'workspace/tools/browsers2/chrome-headless-shell');
  try {
    for (const v of await readdir(base)) {
      const p = path.join(base, v, 'chrome-headless-shell-linux64/chrome-headless-shell');
      if (existsSync(p)) return p;
    }
  } catch {}
  return null;
}

// ---------- 静的サーバー ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p === '/') p = '/index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) throw 0;
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ---------- CDP ----------
const chromeBin = await findChrome();
if (!chromeBin) { console.error('Chrome/Chromium が見つかりません。CHROME_BIN=/path/to/chrome node scripts/check-ui.mjs'); process.exit(2); }
const profile = await mkdtemp(path.join(tmpdir(), 'tt-ui-check-'));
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
  if (m.method === 'Fetch.requestPaused') { fulfillData(m.params); }
  if (m.method === 'Runtime.exceptionThrown') jsErrors.push(m.params.exceptionDetails?.exception?.description || m.params.exceptionDetails?.text || 'exception');
});
const cdp = (method, params = {}) => new Promise(r => { const id = ++seq; pending.set(id, r); ws.send(JSON.stringify({ id, method, params })); });
const ev = async expr => {
  const m = await cdp('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (m.result?.exceptionDetails) throw new Error(m.result.exceptionDetails.exception?.description || 'evaluate error');
  return m.result?.result?.value;
};
const waitFor = async (expr, label, ms = 10000) => {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { if (await ev(`!!(${expr})`)) return true; await new Promise(r => setTimeout(r, 250)); }
  report(false, label, 'タイムアウト');
  return false;
};
const shot = async name => {
  const m = await cdp('Page.captureScreenshot', { format: 'png' });
  await writeFile(path.join(OUT, name + '.png'), Buffer.from(m.result.data, 'base64'));
};
const clickAt = async (x, y) => {
  await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
  await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
};
const clickSel = async sel => {
  const pt = await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (!el) return null; el.scrollIntoView({block:'center'}); const r = el.getBoundingClientRect(); return {x: r.left + r.width/2, y: r.top + r.height/2}; })()`);
  if (!pt) { report(false, `要素が無い: ${sel}`); return false; }
  await new Promise(r => setTimeout(r, 150));
  const pt2 = await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); const r = el.getBoundingClientRect(); return {x: r.left + r.width/2, y: r.top + r.height/2}; })()`);
  await clickAt(pt2.x, pt2.y);
  return true;
};
const typeIn = async (sel, text) => {
  for (let i = 0; i < 3; i++) {
    await ev(`(() => { const el = document.querySelector(${JSON.stringify(sel)}); if (el) { el.value = ''; el.focus(); } })()`);
    await cdp('Input.insertText', { text });
    await new Promise(r => setTimeout(r, 700));
    if (await ev(`!!document.querySelector('.stsug:not([hidden]) .stsug-row')`)) return;
  }
};

// アプリは公開データ(raw.githubusercontent.com)を直接取得する。ヘッドレスChromeが
// 外部に出られない環境でもチェックできるよう、その取得だけNode側で肩代わりする。
const dataCache = new Map();
async function fulfillData({ requestId, request }) {
  try {
    const url = request.url.split('?')[0];
    if (!dataCache.has(url)) {
      const r = await fetch(url);
      dataCache.set(url, r.ok ? Buffer.from(await r.arrayBuffer()) : null);
    }
    const body = dataCache.get(url);
    if (!body) throw 0;
    await cdp('Fetch.fulfillRequest', { requestId, responseCode: 200,
      responseHeaders: [{ name: 'content-type', value: 'application/json' }, { name: 'access-control-allow-origin', value: '*' }],
      body: body.toString('base64') });
  } catch { await cdp('Fetch.continueRequest', { requestId }).catch(() => {}); }
}
await mkdir(OUT, { recursive: true });
await cdp('Page.enable'); await cdp('Runtime.enable');
await cdp('Fetch.enable', { patterns: [{ urlPattern: '*raw.githubusercontent.com*' }] });
await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `try{localStorage.setItem('tutorialDone','true');localStorage.setItem('lang','"ja"')}catch(e){}` });

for (const vp of VIEWPORTS) {
  const tag = vp.name;
  await cdp('Emulation.setDeviceMetricsOverride', { width: vp.width, height: vp.height, deviceScaleFactor: 1, mobile: vp.width < 900 });
  await cdp('Page.navigate', { url: BASE });
  await waitFor(`document.querySelector('.nav')`, `${tag} ホーム表示`);
  await new Promise(r => setTimeout(r, 1500));
  await shot(`${tag}-home`);

  // 横はみ出し
  const overflow = await ev(`Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth`);
  report(overflow <= 1, `${tag} 横はみ出しなし`, overflow > 1 ? `${overflow}px はみ出し` : '');

  // 背景装飾(.aurora/.hero-lines)がカード等のコンテンツより下にあるか
  const bgZ = await ev(`(() => ['.aurora', '.hero-lines'].map(sel => { const el = document.querySelector(sel); return el ? getComputedStyle(el).zIndex : 'none'; }).join(','))()`);
  report(bgZ.split(',').every(z => z === 'none' || Number(z) < 0), `${tag} 背景装飾がコンテンツの下`, `z-index=${bgZ}`);

  // ナビ固定: 本文を最下部までスクロールしてもバーが画面内・同じ位置にあるか
  const navBefore = await ev(`(() => { const n = document.querySelector('.nav'); const r = n.getBoundingClientRect(); return {top: r.top, bottom: r.bottom, cls: n.className}; })()`);
  await ev(`(() => { const m = document.querySelector('.main'); if (m) m.scrollTop = m.scrollHeight; window.scrollTo(0, document.body.scrollHeight); })()`);
  await new Promise(r => setTimeout(r, 400));
  const navAfter = await ev(`(() => { const n = document.querySelector('.nav'); const r = n.getBoundingClientRect(); return {top: r.top, bottom: r.bottom}; })()`);
  const navFixed = Math.abs(navAfter.top - navBefore.top) <= 1 && navAfter.bottom <= vp.height + 1 && navAfter.top >= -1;
  report(navFixed, `${tag} ナビ固定(${navBefore.cls})`, `top ${Math.round(navBefore.top)}→${Math.round(navAfter.top)} / bottom ${Math.round(navAfter.bottom)} (画面高 ${vp.height})`);
  await ev(`(() => { const m = document.querySelector('.main'); if (m) m.scrollTop = 0; window.scrollTo(0,0); })()`);

  // 運行情報
  await clickSel('[data-view="status"]');
  await waitFor(`document.querySelector('.v-status')`, `${tag} 運行情報表示`);
  await new Promise(r => setTimeout(r, 1000));
  await shot(`${tag}-status`);

  // ルート検索 + 候補ドロップダウン
  await clickSel('[data-view="route"]');
  await waitFor(`document.querySelector('#rtFrom')`, `${tag} ルート検索表示`);
  await typeIn('#rtFrom', 'あ');
  const sugShown = await waitFor(`document.querySelector('.stsug:not([hidden]) .stsug-row')`, `${tag} 候補ドロップダウン表示(駅データ取得を含む)`);
  if (sugShown) {
    await shot(`${tag}-route-suggest`);
    // 重なり検出: ドロップダウン領域の格子点で最前面が .rtbar 側要素なら崩れ
    const overlap = await ev(`(() => {
      const box = document.querySelector('.stsug:not([hidden])'); const r = box.getBoundingClientRect();
      let bad = 0, total = 0; const badCls = new Set();
      for (let x = r.left + 8; x < r.right - 4; x += 24) for (let y = r.top + 8; y < Math.min(r.bottom, innerHeight) - 4; y += 18) {
        total++; const el = document.elementFromPoint(x, y);
        if (el && !box.contains(el)) { bad++; badCls.add(el.className && el.className.baseVal !== undefined ? 'svg' : String(el.className).slice(0, 40)); }
      }
      return { bad, total, badCls: [...badCls] };
    })()`);
    report(overlap.bad === 0, `${tag} 候補ドロップダウンに他要素が重ならない`, overlap.bad ? `${overlap.bad}/${overlap.total}点で ${overlap.badCls.join(', ')} が最前面` : '');
    // 候補行が実際にタップできるか(最前面がその行か)
    const rowHit = await ev(`(() => { const row = document.querySelector('.stsug:not([hidden]) .stsug-row'); const r = row.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2); return !!el && (el === row || row.contains(el)); })()`);
    report(rowHit, `${tag} 候補行にタップが届く`);
    // 候補を選ぶ
    await clickSel('.stsug:not([hidden]) .stsug-row');
    await new Promise(r => setTimeout(r, 400));
    const fromVal = await ev(`document.querySelector('#rtFrom')?.value || ''`);
    report(!!fromVal, `${tag} 候補選択で出発駅が入る`, fromVal);
  }
  // 東京→新宿で検索まで
  await ev(`(() => { const f = document.querySelector('#rtFrom'); f.value=''; f.focus(); })()`);
  await typeIn('#rtFrom', '東京');
  if (await waitFor(`document.querySelector('.stsug:not([hidden]) .stsug-row')`, `${tag} 東京の候補`)) await clickSel('.stsug:not([hidden]) .stsug-row');
  await new Promise(r => setTimeout(r, 300));
  await ev(`(() => { const t = document.querySelector('#rtTo'); t.value=''; t.focus(); })()`);
  await typeIn('#rtTo', '新宿');
  if (await waitFor(`document.querySelector('.stsug:not([hidden]) .stsug-row')`, `${tag} 新宿の候補`)) await clickSel('.stsug:not([hidden]) .stsug-row');
  const gotResult = await waitFor(`document.querySelector('#rtOut .rtcand, #rtOut .rcard')`, `${tag} 経路検索結果`, 30000);
  if (gotResult) {
    await new Promise(r => setTimeout(r, 600));
    await shot(`${tag}-route-result`);
    // 検索ボタン到達性(候補が閉じた状態で最前面がボタン自身か)
    const goHit = await ev(`(() => { const b = document.querySelector('[data-rgo]'); if (!b) return false; b.scrollIntoView({block:'center'}); const r = b.getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width/2, r.top + r.height/2); return el === b || b.contains(el); })()`);
    report(goHit, `${tag} 検索ボタンにタップが届く`);
  }

  // 設定
  await clickSel('[data-view="settings"]');
  await waitFor(`document.querySelector('.v-settings')`, `${tag} 設定表示`);
  await new Promise(r => setTimeout(r, 600));
  await shot(`${tag}-settings`);
}

report(jsErrors.length === 0, 'JS例外なし', jsErrors.slice(0, 3).join(' / '));
console.log(`\nスクリーンショット: ${OUT}`);
console.log(failures ? `結果: ${failures}件 FAIL` : '結果: 全項目 PASS');
chrome.kill(); server.close();
process.exit(failures ? 1 : 0);
