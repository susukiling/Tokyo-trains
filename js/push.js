// プッシュ通知(Firebase Cloud Messaging)。端末の登録情報は Firestore の push/{トークン} に保存し、送信は GitHub Actions(scripts/notify.mjs)が行う。
// iPhone・iPadでは、Safariで「ホーム画面に追加」したアプリとして開いたときだけ使える(iOS 16.4以上)。
import { firebaseConfig, vapidKey } from './firebase-config.js';
const V = '10.14.1';
export const configured = !!(firebaseConfig.apiKey && vapidKey);
const KEY = 'push';
export const loadPrefs = () => { try { return { on: false, quake: true, warn: true, delay: true, lines: [], ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { return { on: false, quake: true, warn: true, delay: true, lines: [] }; } };
const savePrefs = p => { try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {} };
export const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isStandaloneNeeded = () => (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) && !(navigator.standalone || matchMedia('(display-mode: standalone)').matches);
let fb = null;
async function load() {
  if (fb) return fb;
  const [app, auth, fs, msg] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`), import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`), import(`https://www.gstatic.com/firebasejs/${V}/firebase-messaging.js`)]);
  const a = app.getApps().length ? app.getApp() : app.initializeApp(firebaseConfig);
  const ai = auth.getAuth(a); if (!ai.currentUser) await auth.signInAnonymously(ai);
  fb = { fs, db: fs.getFirestore(a), msg, a }; return fb;
}
async function registration() { return navigator.serviceWorker.register('firebase-messaging-sw.js').then(r => navigator.serviceWorker.ready.then(() => r)); }
async function token() {
  const f = await load(), reg = await registration();
  return f.msg.getToken(f.msg.getMessaging(f.a), { vapidKey, serviceWorkerRegistration: reg });
}
// 保存: 端末側(localStorage)とサーバー側(Firestore)に同じ内容を書く
export async function sync(p) {
  savePrefs(p);
  if (!p.on || !p.token) return;
  const f = await load();
  await f.fs.setDoc(f.fs.doc(f.db, 'push', p.token), { lines: p.lines, quake: !!p.quake, warn: !!p.warn, delay: !!p.delay, at: Date.now() }, { merge: true });
}
export async function enable() {
  if (!supported()) throw new Error('このブラウザは通知に対応していません');
  if (!vapidKey) throw new Error('通知の鍵(vapidKey)が未設定です。docs/SETUP.md を見てください');
  if (isStandaloneNeeded()) throw new Error('iPhone・iPadでは、Safariの共有ボタンから「ホーム画面に追加」して、そのアイコンから開いてください');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('通知が許可されませんでした。端末の設定でこのサイトの通知を許可してください');
  const p = loadPrefs(); p.token = await token(); p.on = true; await sync(p); return p;
}
export async function disable() {
  const p = loadPrefs();
  if (p.token) { try { const f = await load(); await f.fs.deleteDoc(f.fs.doc(f.db, 'push', p.token)); await f.msg.deleteToken(f.msg.getMessaging(f.a)); } catch {} }
  p.on = false; delete p.token; savePrefs(p); return p;
}
// この端末だけで鳴らす確認(サーバーを通らない)
export async function testLocal() {
  const reg = await registration();
  await reg.showNotification('テスト通知', { body: 'この端末で通知を表示できています。', icon: 'icon-192.png', tag: 'test-local' });
}
// サーバー(GitHub Actions)から送る確認。次の実行(最大1〜2分)で届く
export async function testServer() {
  const p = loadPrefs(); if (!p.token) throw new Error('先に通知をオンにしてください');
  const f = await load(); await f.fs.setDoc(f.fs.doc(f.db, 'push', p.token), { test: Date.now() }, { merge: true });
}
