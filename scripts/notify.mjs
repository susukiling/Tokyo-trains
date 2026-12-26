// プッシュ通知の送信(GitHub Actionsから1分ごとに実行)。
//  ・地震(震度3以上・関東) ・気象庁の警報/注意報(関東) ・登録した路線の遅延/運転見合わせ
// 送信は Firebase Cloud Messaging(サービスアカウント)。必要な秘密情報: FIREBASE_SERVICE_ACCOUNT(JSON)。無ければ何もしない。
// 前回の状態は Firestore の meta/notify に保存し、「新しく起きたこと」だけを送る。初回は記録だけ(過去分を一斉送信しない)。
import { readFile } from 'node:fs/promises';
import { LINE_BY_ID } from '../js/lines.js';
const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!sa) { console.log('FIREBASE_SERVICE_ACCOUNT がありません。通知はスキップ'); process.exit(0); }
const { initializeApp, cert } = await import('firebase-admin/app');
const { getFirestore, FieldValue } = await import('firebase-admin/firestore');
const { getMessaging } = await import('firebase-admin/messaging');
initializeApp({ credential: cert(JSON.parse(sa)) });
const db = getFirestore(), msg = getMessaging();
const KANTO = { 130000: '東京都', 140000: '神奈川県', 110000: '埼玉県', 120000: '千葉県', '080000': '茨城県', '090000': '栃木県', 100000: '群馬県' };
const flat = s => String(s || '').replace(/\s+/g, ' ').trim();
const get = async u => { const r = await fetch(u, { headers: { 'User-Agent': 'tokyo-trains-notify' } }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); };

const stRef = db.doc('meta/notify'), st = (await stRef.get()).data() || null, first = !st;
const prev = st || { delay: {}, warn: {}, quake: '' };
const next = { delay: {}, warn: {}, quake: prev.quake || '' };
const events = [];   // {kind, title, body, tag, line?}

// 1) 路線の遅延(delay.json はこのジョブが直前に作ったもの)
try {
  const d = JSON.parse(await readFile(new URL('../data/delay.json', import.meta.url), 'utf8'));
  for (const [id, v] of Object.entries(d.lines || {})) {
    const s = v.s; if (!['delay', 'partial', 'suspended'].includes(s)) continue;
    next.delay[id] = s;
    if (prev.delay?.[id] === s) continue;
    const l = LINE_BY_ID[id]; if (!l) continue;
    const word = s === 'suspended' ? '運転見合わせ' : s === 'partial' ? '一部運転見合わせ' : '遅延';
    events.push({ kind: 'delay', line: id, title: `${l.ja} ${word}`, body: (v.t || `${l.ja}で${word}が発生しています。`).slice(0, 120), tag: `delay-${id}` });
  }
} catch (e) { console.warn('delay read failed:', e.message); next.delay = prev.delay || {}; }

// 2) 気象庁の警報・注意報(発表中・継続中のものだけ。解除の見出しだけのものは対象外)
for (const [code, name] of Object.entries(KANTO)) {
  try {
    const j = await get(`https://www.jma.go.jp/bosai/warning/data/warning/${code}.json`);
    const active = (j.areaTypes || []).some(t => (t.areas || []).some(a => (a.warnings || []).some(w => w.code && ['発表', '継続'].includes(w.status))));
    const text = flat(j.headlineText), age = Date.now() - new Date(j.reportDatetime).getTime();
    const ok = active && text && !/^[^。]*を解除します。?$/.test(text) && age < 36 * 3600e3;
    next.warn[code] = ok ? text : '';
    if (ok && prev.warn?.[code] !== text) events.push({ kind: 'warn', title: `${/警報/.test(text) ? '警報' : '注意報'} ${name}`, body: text.slice(0, 140), tag: `warn-${code}` });
  } catch (e) { console.warn('warn', code, e.message); next.warn[code] = prev.warn?.[code] || ''; }
}

// 3) 地震(P2P地震情報の履歴 551=震度速報・震度情報)。震度3以上で、関東の観測点を含むもの
try {
  const list = await get('https://api.p2pquake.net/v2/history?codes=551&limit=5');
  const fresh = [];
  for (const q of list) { if (q.id === prev.quake) break; fresh.push(q); }
  if (list[0]) next.quake = list[0].id;
  if (!first && prev.quake) for (const q of fresh.reverse()) {
    const sc = q.earthquake?.maxScale || 0, kanto = (q.points || []).some(p => Object.values(KANTO).includes(p.pref));
    if (sc < 30 || !kanto) continue;
    const lv = { 30: '3', 40: '4', 45: '5弱', 50: '5強', 55: '6弱', 60: '6強', 70: '7' }[sc] || String(sc / 10);
    events.push({ kind: 'quake', title: `地震 最大震度${lv}`, body: `${q.earthquake?.hypocenter?.name || '震源不明'}で地震がありました。マグニチュード${q.earthquake?.hypocenter?.magnitude > 0 ? q.earthquake.hypocenter.magnitude : '不明'}。`, tag: `quake-${q.id}` });
  }
} catch (e) { console.warn('quake', e.message); }

// 送信先
const docs = (await db.collection('push').get()).docs;
const send = async (token, e) => {
  try { await msg.send({ token, data: { title: e.title, body: e.body, tag: e.tag || '', url: './' }, webpush: { headers: { Urgency: 'high', TTL: '3600' } } }); return true; }
  catch (err) { if (/registration-token-not-registered|invalid-registration-token|invalid-argument/.test(err.code || err.message)) { await db.doc('push/' + token).delete().catch(() => {}); } else console.warn('send failed', err.code || err.message); return false; }
};
let sent = 0;
if (!first) for (const e of events) for (const d of docs) {
  const p = d.data();
  if (e.kind === 'quake' && !p.quake) continue; if (e.kind === 'warn' && !p.warn) continue;
  if (e.kind === 'delay' && !(p.delay && (p.lines || []).includes(e.line))) continue;
  if (await send(d.id, e)) sent++;
}
// 設定画面の「サーバーからテスト」
for (const d of docs) { const p = d.data(); if (p.test) { await send(d.id, { title: 'テスト通知(サーバーから)', body: 'GitHub Actions から送信できています。', tag: 'test-server' }); await d.ref.update({ test: FieldValue.delete() }); sent++; } }
await stRef.set({ ...next, at: Date.now() });
console.log(`notify: events=${events.length} first=${first} targets=${docs.length} sent=${sent}`);
