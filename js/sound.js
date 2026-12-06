// 通知音: 音源ファイルは使わず、ブラウザ(Web Audio)で電子音を作る。権利の問題がなく、追加ファイルも要らない。
// ブラウザの決まりで、画面を一度タップするまで音は出せない(unlock)。
let ctx = null, on = true;
try { on = localStorage.getItem('bsound') !== '0'; } catch {}
export const isOn = () => on;
export function setOn(v) { on = !!v; try { localStorage.setItem('bsound', on ? '1' : '0'); } catch {} }
export function unlock() {
  try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume(); } catch {}
  return !!ctx && ctx.state === 'running';
}
export const ready = () => !!ctx && ctx.state === 'running';
const beep = (f, t, d, type, g = 0.3) => {
  const o = ctx.createOscillator(), a = ctx.createGain(); o.type = type; o.frequency.value = f;
  a.gain.setValueAtTime(0.0001, ctx.currentTime + t); a.gain.exponentialRampToValueAtTime(g, ctx.currentTime + t + 0.01); a.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + t + d);
  o.connect(a); a.connect(ctx.destination); o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + d + 0.05);
};
const PAT = {
  // 地震: 高い音の連続(2セット)
  quake: () => { for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) beep(1320, k * 1.1 + i * 0.22, 0.14, 'square', 0.28); },
  // 警報: 強い2音の繰り返し
  warn: () => { for (let i = 0; i < 4; i++) { beep(880, i * 0.55, 0.26, 'sawtooth', 0.28); beep(660, i * 0.55 + 0.27, 0.26, 'sawtooth', 0.28); } },
  // 注意報: 控えめな上がる2音
  advisory: () => { beep(660, 0, 0.35, 'sine', 0.28); beep(880, 0.4, 0.5, 'sine', 0.28); },
  // 運転見合わせ: 下がる3音
  suspend: () => { beep(784, 0, 0.3, 'triangle', 0.32); beep(659, 0.35, 0.3, 'triangle', 0.32); beep(523, 0.7, 0.6, 'triangle', 0.32); },
};
export function play(name) { if (!on || !ready() || !PAT[name]) return false; try { PAT[name](); return true; } catch { return false; } }
document.addEventListener('pointerdown', () => unlock(), { passive: true });
