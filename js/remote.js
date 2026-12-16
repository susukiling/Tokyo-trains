// 駅表示のリモコン(Firestore)。表示端末が6けたのコードを持ち、リモコン側が boards/{code} にコマンドを書く。
// 広告画像は boards/{code}/ads/{id} に縮小したJPEG(data URL)として保存。
import { firebaseConfig } from './firebase-config.js';
const V = '10.14.1';
export const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
let fb = null;
const LG = () => { try { return JSON.parse(localStorage.getItem('lang')) || 'ja'; } catch { return 'ja'; } };
const M = { ja:{ tooBig:'画像が大きすぎます', unreadable:'画像を読み込めません' }, en:{ tooBig:'Image is too large', unreadable:'Cannot read the image' }, zh:{ tooBig:'图片太大了', unreadable:'无法读取图片' }, ko:{ tooBig:'이미지가 너무 큽니다', unreadable:'이미지를 읽을 수 없습니다' } };
const m = k => (M[LG()] || M.ja)[k];
async function load() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)]);
  const a = app.getApps().length ? app.getApp() : app.initializeApp(firebaseConfig);
  fb = { auth, fs, authI: auth.getAuth(a), db: fs.getFirestore(a) };
  if (!fb.authI.currentUser) await auth.signInAnonymously(fb.authI);   // 既にGoogleログイン済みならそのまま
  return fb;
}
export const newCode = () => String(Math.floor(Math.random() * 1e6)).padStart(6, '0');
export const validCode = c => /^\d{6}$/.test(c || '');
const bdoc = (f, code) => f.fs.doc(f.db, 'boards', code);

export async function watchBoard(code, cb) { const f = await load(); return f.fs.onSnapshot(bdoc(f, code), s => cb(s.exists() ? s.data() : null), e => cb(null, e)); }
export async function pushState(code, state) { const f = await load(); await f.fs.setDoc(bdoc(f, code), { state, stateAt: Date.now() }, { merge: true }); }
export async function sendCmd(code, type, val) { const f = await load(); await f.fs.setDoc(bdoc(f, code), { cmd: { id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), type, val: val ?? null } }, { merge: true }); }
export async function watchAds(code, cb) {
  const f = await load();
  return f.fs.onSnapshot(f.fs.collection(f.db, 'boards', code, 'ads'), s => cb(s.docs.map(d => ({ id: d.id, d: d.data().d, at: d.data().at || 0 })).sort((a, b) => a.at - b.at)), () => cb(null));
}
export async function addAd(code, dataUrl) { const f = await load(); await f.fs.setDoc(f.fs.doc(f.db, 'boards', code, 'ads', Date.now().toString(36)), { d: dataUrl, at: Date.now() }); }
export async function delAd(code, id) { const f = await load(); await f.fs.deleteDoc(f.fs.doc(f.db, 'boards', code, 'ads', id)); }

// 画像を 1280x720 に収まるよう縮小してJPEG化(Firestoreの1ドキュメント上限に収める)
export function fileToAd(file) {
  return new Promise((ok, ng) => {
    const img = new Image(), u = URL.createObjectURL(file);
    img.onload = () => {
      const k = Math.min(1, 1280 / img.width, 720 / img.height), c = document.createElement('canvas');
      c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u);
      let q = .8, d = c.toDataURL('image/jpeg', q); while (d.length > 600000 && q > .3) { q -= .1; d = c.toDataURL('image/jpeg', q); }
      d.length > 650000 ? ng(new Error(m('tooBig'))) : ok(d);
    };
    img.onerror = () => ng(new Error(m('unreadable'))); img.src = u;
  });
}
export const QR_SRC = 'https://cdnjs.cloudflare.com/ajax/libs/qrcode-generator/1.4.4/qrcode.min.js';
export function qrSvg(text) {
  return new Promise((ok, ng) => {
    const run = () => { try { const q = window.qrcode(0, 'M'); q.addData(text); q.make(); ok(q.createSvgTag({ cellSize: 5, margin: 2, scalable: true })); } catch (e) { ng(e); } };
    if (window.qrcode) return run();
    const s = document.createElement('script'); s.src = QR_SRC; s.onload = run; s.onerror = ng; document.head.appendChild(s);
  });
}
export async function setNewsOk(code, ids) { const f = await load(); await f.fs.setDoc(bdoc(f, code), { newsOk: ids }, { merge: true }); }
