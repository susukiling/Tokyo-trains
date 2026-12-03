// Firebase Authentication(Google) + Firestore(お気に入り)。未設定なら何もしない。
import { firebaseConfig } from './firebase-config.js';
const V = '10.14.1';
export const configured = !!(firebaseConfig.apiKey && firebaseConfig.projectId);
let fb = null;

async function load() {
  if (fb) return fb;
  const [app, auth, fs] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`),
  ]);
  const a = app.initializeApp(firebaseConfig);
  fb = { auth, fs, authI: auth.getAuth(a), db: fs.getFirestore(a) };
  return fb;
}

export async function watchAuth(cb) {
  if (!configured) return cb(null);
  try { const f = await load(); f.auth.onAuthStateChanged(f.authI, cb); }
  catch (e) { console.warn('firebase init failed', e); cb(null); }
}
export async function signIn() {
  const f = await load();
  await f.auth.signInWithPopup(f.authI, new f.auth.GoogleAuthProvider());
}
export async function signOut() { const f = await load(); await f.auth.signOut(f.authI); }
export async function loadFavs(uid) {
  const f = await load();
  const s = await f.fs.getDoc(f.fs.doc(f.db, 'users', uid));
  return s.exists() ? (s.data().favorites || []) : null;
}
export async function saveFavs(uid, list) {
  const f = await load();
  await f.fs.setDoc(f.fs.doc(f.db, 'users', uid), { favorites: list, updatedAt: f.fs.serverTimestamp() }, { merge: true });
}
export async function loadPrefs(uid) {
  const f = await load();
  const s = await f.fs.getDoc(f.fs.doc(f.db, 'users', uid));
  return s.exists() ? (s.data().prefs || null) : null;
}
export async function savePrefs(uid, prefs) {
  const f = await load();
  await f.fs.setDoc(f.fs.doc(f.db, 'users', uid), { prefs, updatedAt: f.fs.serverTimestamp() }, { merge: true });
}
