// 駅表示のリモコン(Firestore)。表示端末が12文字のコードを持ち、リモコン側がコマンドを書く。
// コード自体はドキュメントIDにせず、SHA-256ハッシュをIDにする(boards/{hash})。
// 12文字×30種で約59ビット。総当たりは回数制限なしでも現実的でないため、照合サーバーは置かない。
// 広告画像は boards/{hash}/ads/{id} に縮小したJPEG(data URL)として保存。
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
// 紛らわしい文字(I, L, O, 0, 1)を除いた30種。表示は XXXX-XXXX-XXXX
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const normalizeCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const validCode = c => /^[A-HJKMNP-Z2-9]{12}$/.test(normalizeCode(c));
export const formatCode = c => normalizeCode(c).replace(/(.{4})(?=.)/g, '$1-');
export function newCode() {
  const out = [], buf = new Uint8Array(32);
  while (out.length < 12) {
    crypto.getRandomValues(buf);
    for (const b of buf) { if (b < 240 && out.length < 12) out.push(ALPHABET[b % 30]); }   // 240=30*8、剰余の偏りを避ける
  }
  return out.join('');
}
// 旧6けたコード(移行用にだけ使う)
export const legacyCode = c => /^\d{6}$/.test(c || '');
const idCache = new Map();
export function boardId(code) {
  const c = normalizeCode(code);
  if (!idCache.has(c)) idCache.set(c, crypto.subtle.digest('SHA-256', new TextEncoder().encode('tokyo-trains-board:' + c))
    .then(h => [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('')));
  return idCache.get(c);
}
const bdoc = async (f, code) => f.fs.doc(f.db, 'boards', await boardId(code));
const adsCol = async (f, code) => f.fs.collection(f.db, 'boards', await boardId(code), 'ads');
// 広告画像として受け付けるのは画像のdata URLだけ。属性を抜け出す文字(" < > 空白)は含めない
export const safeAdUrl = d => typeof d === 'string' && d.length < 700000
  && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(d);

export async function watchBoard(code, cb) { const f = await load(); return f.fs.onSnapshot(await bdoc(f, code), s => cb(s.exists() ? s.data() : null), e => cb(null, e)); }
export async function pushState(code, state) { const f = await load(); await f.fs.setDoc(await bdoc(f, code), { state, stateAt: Date.now() }, { merge: true }); }
export async function sendCmd(code, type, val) { const f = await load(); await f.fs.setDoc(await bdoc(f, code), { cmd: { id: Date.now() + '-' + Math.random().toString(36).slice(2, 6), type, val: val ?? null } }, { merge: true }); }
export async function watchAds(code, cb) {
  const f = await load();
  return f.fs.onSnapshot(await adsCol(f, code), s => cb(s.docs.map(d => ({ id: d.id, d: d.data().d, at: d.data().at || 0 })).filter(a => safeAdUrl(a.d)).sort((a, b) => a.at - b.at)), () => cb(null));
}
export async function addAd(code, dataUrl) {
  if (!safeAdUrl(dataUrl)) throw new Error(m('unreadable'));
  const f = await load(); await f.fs.setDoc(f.fs.doc(await adsCol(f, code), Date.now().toString(36)), { d: dataUrl, at: Date.now() });
}
export async function delAd(code, id) { const f = await load(); await f.fs.deleteDoc(f.fs.doc(await adsCol(f, code), id)); }
export async function setNewsOk(code, ids) { const f = await load(); await f.fs.setDoc(await bdoc(f, code), { newsOk: ids }, { merge: true }); }

// 旧6けたコードの広告を新しいコードへ移し、旧ドキュメントを消す。
// 旧形式を許可した移行用ルールが有効な間だけ成功する。失敗したら例外を投げる(呼び出し側で期限まで再試行)。
export async function migrateLegacy(oldCode, newCode) {
  if (!legacyCode(oldCode) || !validCode(newCode)) return 0;
  const f = await load();
  const snap = await f.fs.getDocs(f.fs.collection(f.db, 'boards', oldCode, 'ads'));
  let n = 0;
  for (const d of snap.docs) {
    const { d: url, at } = d.data();
    if (safeAdUrl(url)) { await f.fs.setDoc(f.fs.doc(await adsCol(f, newCode), d.id), { d: url, at: at || Date.now() }); n++; }
    await f.fs.deleteDoc(d.ref);
  }
  await f.fs.deleteDoc(f.fs.doc(f.db, 'boards', oldCode));
  return n;
}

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
