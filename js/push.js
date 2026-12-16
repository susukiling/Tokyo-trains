// プッシュ通知(Firebase Cloud Messaging)。端末の登録情報は Firestore の push/{トークン} に保存し、送信は GitHub Actions(scripts/notify.mjs)が行う。
// iPhone・iPadでは、Safariで「ホーム画面に追加」したアプリとして開いたときだけ使える(iOS 16.4以上)。
import { firebaseConfig, vapidKey } from './firebase-config.js';
const V = '10.14.1';
export const configured = !!(firebaseConfig.apiKey && vapidKey);
const KEY = 'push';
const LG = () => { try { return JSON.parse(localStorage.getItem('lang')) || 'ja'; } catch { return 'ja'; } };
const M = {
  ja: { noSupport:'このブラウザは通知に対応していません', noKey:'通知の鍵(vapidKey)が未設定です。docs/SETUP.md を見てください', standalone:'iPhone・iPadでは、Safariの共有ボタンから「ホーム画面に追加」して、そのアイコンから開いてください', denied:'通知が許可されませんでした。端末の設定でこのサイトの通知を許可してください', testT:'テスト通知', testB:'この端末で通知を表示できています。', turnOnFirst:'先に通知をオンにしてください' },
  en: { noSupport:'This browser does not support notifications', noKey:'The notification key (vapidKey) is not set. See docs/SETUP.md', standalone:'On iPhone/iPad, add this site to the Home Screen from Safari’s share button and open it from that icon', denied:'Notifications were not allowed. Allow notifications for this site in the device settings', testT:'Test notification', testB:'Notifications can be shown on this device.', turnOnFirst:'Turn notifications on first' },
  zh: { noSupport:'此浏览器不支持通知', noKey:'通知密钥（vapidKey）未设置，请看 docs/SETUP.md', standalone:'iPhone・iPad请从Safari分享按钮「添加到主屏幕」，并从该图标打开', denied:'通知未获许可，请在设备设置中允许此网站的通知', testT:'测试通知', testB:'此设备可显示通知。', turnOnFirst:'请先开启通知' },
  ko: { noSupport:'이 브라우저는 알림을 지원하지 않습니다', noKey:'알림 키(vapidKey)가 설정되지 않았습니다. docs/SETUP.md를 보세요', standalone:'iPhone・iPad에서는 Safari 공유 버튼에서 「홈 화면에 추가」하고 그 아이콘으로 열어 주세요', denied:'알림이 허용되지 않았습니다. 기기 설정에서 이 사이트의 알림을 허용해 주세요', testT:'테스트 알림', testB:'이 기기에서 알림을 표시할 수 있습니다.', turnOnFirst:'먼저 알림을 켜 주세요' },
};
const m = k => (M[LG()] || M.ja)[k];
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
  if (!supported()) throw new Error(m('noSupport'));
  if (!vapidKey) throw new Error(m('noKey'));
  if (isStandaloneNeeded()) throw new Error(m('standalone'));
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error(m('denied'));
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
  await reg.showNotification(m('testT'), { body: m('testB'), icon: 'icon-192.png', tag: 'test-local' });
}
// サーバー(GitHub Actions)から送る確認。次の実行(最大1〜2分)で届く
export async function testServer() {
  const p = loadPrefs(); if (!p.token) throw new Error(m('turnOnFirst'));
  const f = await load(); await f.fs.setDoc(f.fs.doc(f.db, 'push', p.token), { test: Date.now() }, { merge: true });
}
