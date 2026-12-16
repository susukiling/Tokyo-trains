// 動画広告: この端末のブラウザ(IndexedDB)にだけ保存する。他の端末・リモコンとは同期されない。
const DB = 'tt-ads', ST = 'videos';
export const MAX_SEC = 30, MAX_MB = 50;
const LG = () => { try { return JSON.parse(localStorage.getItem('lang')) || 'ja'; } catch { return 'ja'; } };
const M = {
  ja: { unreadable:'この動画は読み込めません。mp4(H.264)をお使いください', notVideo:'動画ファイルを選んでください', tooBig:'大きすぎます({0}MBまで)', noDur:'動画の長さが分かりません', tooLong:'長すぎます({0}秒まで。この動画は約{1}秒)', badPeriod:'期間の終わりが、始まりより前になっています' },
  en: { unreadable:'This video cannot be read. Use mp4 (H.264)', notVideo:'Choose a video file', tooBig:'Too large (up to {0} MB)', noDur:'Cannot determine the video length', tooLong:'Too long (up to {0} seconds; this video is about {1} seconds)', badPeriod:'The period ends before it starts' },
  zh: { unreadable:'无法读取此视频，请使用mp4（H.264）', notVideo:'请选择视频文件', tooBig:'太大了（最多{0}MB）', noDur:'无法得知视频长度', tooLong:'太长了（最多{0}秒，此视频约{1}秒）', badPeriod:'期间结束早于开始' },
  ko: { unreadable:'이 동영상은 읽을 수 없습니다. mp4(H.264)를 사용하세요', notVideo:'동영상 파일을 선택해 주세요', tooBig:'너무 큽니다({0}MB까지)', noDur:'동영상 길이를 알 수 없습니다', tooLong:'너무 깁니다({0}초까지. 이 동영상은 약 {1}초)', badPeriod:'기간의 끝이 시작보다 앞입니다' },
};
const m = (k, ...a) => a.reduce((x, v, i) => x.split(`{${i}}`).join(v), (M[LG()] || M.ja)[k]);
const open = () => new Promise((res, rej) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST, { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction(ST, mode), out = fn(t.objectStore(ST)); t.oncomplete = () => res(out.result); t.onerror = () => rej(t.error); }); };
export const list = () => tx('readonly', s => s.getAll()).catch(() => []);
export const remove = id => tx('readwrite', s => s.delete(id));
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);   // 日本時間の日付
export const active = v => (!v.from || today() >= v.from) && (!v.to || today() <= v.to);
const duration = blob => new Promise((res, rej) => { const u = URL.createObjectURL(blob), v = document.createElement('video'); v.preload = 'metadata'; v.onloadedmetadata = () => { URL.revokeObjectURL(u); res(v.duration); }; v.onerror = () => { URL.revokeObjectURL(u); rej(new Error(m('unreadable'))); }; v.src = u; });
export async function add(file, from, to) {
  if (!file.type.startsWith('video/')) throw new Error(m('notVideo'));
  if (file.size > MAX_MB * 1048576) throw new Error(m('tooBig', MAX_MB));
  const dur = await duration(file);
  if (!(dur > 0)) throw new Error(m('noDur'));
  if (dur > MAX_SEC) throw new Error(m('tooLong', MAX_SEC, Math.round(dur)));
  if (from && to && from > to) throw new Error(m('badPeriod'));
  const v = { id: 'v' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: file.name, blob: file, size: file.size, dur, from: from || '', to: to || '', at: Date.now() };
  await tx('readwrite', s => s.put(v)); return v;
}
