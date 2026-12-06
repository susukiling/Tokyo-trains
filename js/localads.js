// 動画広告: この端末のブラウザ(IndexedDB)にだけ保存する。他の端末・リモコンとは同期されない。
const DB = 'tt-ads', ST = 'videos';
export const MAX_SEC = 30, MAX_MB = 50;
const open = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(ST, mode), out = fn(t.objectStore(ST)); t.oncomplete = () => res(out.result); t.onerror = () => rej(t.error); }); };
export const list = () => tx('readonly', s => s.getAll()).catch(() => []);
export const remove = id => tx('readwrite', s => s.delete(id));
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 日本時間の日付
export const active = v => (!v.from || today() >= v.from) && (!v.to || today() <= v.to);
const duration = blob => new Promise((res, rej) => { const u = URL.createObjectURL(blob), v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => { URL.revokeObjectURL(u); res(v.duration); }; v.onerror = () => { URL.revokeObjectURL(u); rej(new Error('この動画は読み込めません。mp4(H.264)をお使いください')); }; v.src = u; });
export async function add(file, from, to) {
  if (!file.type.startsWith('video/')) throw new Error('動画ファイルを選んでください');
  if (file.size > MAX_MB * 1048576) throw new Error(`大きすぎます(${MAX_MB}MBまで)`);
  const dur = await duration(file);
  if (!(dur > 0)) throw new Error('動画の長さが分かりません');
  if (dur > MAX_SEC) throw new Error(`長すぎます(${MAX_SEC}秒まで。この動画は約${Math.round(dur)}秒)`);
  if (from && to && from > to) throw new Error('期間の終わりが、始まりより前になっています');
  const v = { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: file.name, blob: file, size: file.size, dur, from: from || '', to: to || '', at: Date.now() };
  await tx('readwrite', s => s.put(v)); return v;
}
