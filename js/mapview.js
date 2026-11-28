// SVG路線図ビュー。ドラッグ/ピンチ/ホイールでズーム、路線タップで選択。
import { MAPS } from './maps.js';
import { LINE_BY_ID } from './lines.js';
import { stationName } from './names.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));
const d = pts => pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join('');

export class MapView {
  constructor(host, key, { onPick, dim = false, lang = 'ja' } = {}) {
    this.host = host; this.key = key; this.m = MAPS[key]; this.onPick = onPick; this.dim = dim; this.lang = lang;
    this.z = this.defZoom(); this.cx = this.m.view.cx * this.m.w; this.cy = this.m.view.cy * this.m.h;
    this.sel = null; this.ptrs = new Map(); this.anim = 0;
    this.build();
    this.ro = new ResizeObserver(() => this.apply()); this.ro.observe(host);
    this.bind();
  }
  destroy() { this.ro.disconnect(); cancelAnimationFrame(this.anim); this.host.innerHTML = ''; }

  build() {
    const m = this.m;
    const lines = m.lines.map(l => {
      const c = LINE_BY_ID[l.id]?.color || '#888', p = d(l.pts);
      return `<g class="ln" data-id="${l.id}" style="--c:${c}"><path class="halo" d="${p}"/><path class="body" d="${p}"/><path class="hit" d="${p}"/></g>`;
    }).join('');
    const sts = this.stationsHtml();
    this.host.classList.add('mapview');
    this.host.innerHTML = `<svg xmlns="${NS}" class="map${this.dim ? ' dim' : ''}" preserveAspectRatio="xMidYMid meet"><rect class="bg" x="-2000" y="-2000" width="5000" height="5000"/><g class="lines">${lines}</g><g class="sts">${sts}</g></svg>
      <div class="zoomctl"><button data-z="in" aria-label="zoom in"><svg viewBox="0 0 24 24"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg></button><button data-z="out" aria-label="zoom out"><svg viewBox="0 0 24 24"><path d="M19 13H5v-2h14v2z"/></svg></button><button data-z="fit" aria-label="reset"><svg viewBox="0 0 24 24"><path d="M3 5v4h2V5h4V3H5c-1.1 0-2 .9-2 2zm2 10H3v4c0 1.1.9 2 2 2h4v-2H5v-4zm14 4h-4v2h4c1.1 0 2-.9 2-2v-4h-2v4zm0-16h-4v2h4v4h2V5c0-1.1-.9-2-2-2z"/></svg></button></div>`;
    this.svg = this.host.querySelector('svg.map');
    this.apply();
  }
  textW(t) { let w = 0; for (const c of t) w += c.charCodeAt(0) > 255 ? 15 : 8.4; return w; }
  stationsHtml() {
    const m = this.m; this.widths = [];
    return m.stations.map(s => {
      const nm = stationName(s, this.lang), name = esc(nm), xy = `translate(${s.xy[0].toFixed(1)},${s.xy[1].toFixed(1)})`;
      const w = this.textW(nm) + 14; this.widths.push(w);
      return `<g class="st pill ${s.major ? 'M' : 'm'}" transform="${xy}"><circle class="dt" r="4"/><g class="lb"><rect x="${(-w / 2).toFixed(1)}" y="-11" width="${w.toFixed(1)}" height="22" rx="11"/><text y="5.2" text-anchor="middle">${name}</text></g></g>`;
    }).join('');
  }
  // ラベルの重なり回避: 光る路線の駅 > 主要駅 > その他 の順に置き、重なるものは点だけにする。拡大すると小さくなって増える。
  layout() {
    this.laySoon = 0; if (!this.svg || !this.widths) return;
    const m = this.m, z = this.z, s = Math.pow(Math.max(z, 1), -0.62) * (m.ps || 1);
    const { w: cw, h: ch } = this.size(), vw = m.w / z, vh = vw * ch / cw, pad = 80;
    const x0 = this.cx - vw / 2 - pad, x1 = this.cx + vw / 2 + pad, y0 = this.cy - vh / 2 - pad, y1 = this.cy + vh / 2 + pad;
    const els = this.svg.querySelectorAll('.st');
    const pri = i => (els[i].classList.contains('hotst') ? 3 : m.stations[i].major ? 2 : 1);
    const order = m.stations.map((_, i) => i).sort((a, b) => pri(b) - pri(a) || a - b), placed = [];
    for (const i of order) {
      const g = els[i], [x, y] = m.stations[i].xy, w = this.widths[i] * s, h = 22 * s;
      const r = [x - w / 2 - 4 * s, y - h / 2 - 3 * s, x + w / 2 + 4 * s, y + h / 2 + 3 * s];
      const out = x < x0 || x > x1 || y < y0 || y > y1;
      const hit = out || placed.some(p => !(r[2] < p[0] || r[0] > p[2] || r[3] < p[1] || r[1] > p[3]));
      g.classList.toggle('off', hit);
      if (!hit) { placed.push(r); g.querySelector('.lb').setAttribute('transform', `scale(${s.toFixed(3)})`); }
    }
  }
  layoutSoon() { if (!this.laySoon) this.laySoon = requestAnimationFrame(() => this.layout()); }
  setLang(l) { if (l === this.lang) return; this.lang = l; this.svg.querySelector('.sts').innerHTML = this.stationsHtml(); this.markStations(); }

  // 状態を反映: statusOf(id) -> 'normal'|'delay'|...
  update(statusOf) {
    this.svg.querySelectorAll('.ln').forEach(g => {
      const s = statusOf(g.dataset.id);
      g.setAttribute('class', `ln s-${s}${(s === 'delay' || s === 'suspended' || s === 'resumed') ? ' hot' : ''}${g.dataset.id === this.sel ? ' sel hot' : ''}`);
    });
    this.markStations();
  }
  // 光っている路線の上にある駅を黒いラベルにする
  markStations() {
    const hot = [...this.svg.querySelectorAll('.ln.hot')].map(g => this.m.lines.find(l => l.id === g.dataset.id)).filter(Boolean);
    const near = (p, pts) => { for (let i = 1; i < pts.length; i++) { const [x1, y1] = pts[i - 1], [x2, y2] = pts[i], dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((p[0] - x1) * dx + (p[1] - y1) * dy) / L)); if (Math.hypot(p[0] - x1 - t * dx, p[1] - y1 - t * dy) < 5) return true; } return false; };
    this.svg.querySelectorAll('.st').forEach((g, i) => g.classList.toggle('hotst', hot.some(l => near(this.m.stations[i].xy, l.pts))));
    this.layout();
  }
  select(id, statusOf) { this.sel = id; if (statusOf) this.update(statusOf); }
  has(id) { return this.m.lines.some(l => l.id === id); }

  size() { const r = this.host.getBoundingClientRect(); return { w: r.width || 400, h: r.height || 400 }; }
  apply() {
    const { w, h } = this.size(), m = this.m;
    const vw = m.w / this.z, vh = vw * h / w;
    this.cx = Math.max(0, Math.min(m.w, this.cx)); this.cy = Math.max(0, Math.min(m.h, this.cy));
    this.svg.setAttribute('viewBox', `${(this.cx - vw / 2).toFixed(1)} ${(this.cy - vh / 2).toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    const base = m.sw || 9;
    this.svg.style.setProperty('--sw', (base / Math.pow(Math.max(this.z, 1), 0.42)).toFixed(2));
    this.svg.style.setProperty('--fs', '19');
    this.layoutSoon();
    this.svg.classList.toggle('all', this.z >= 4.2);
    this.svg.classList.add('pillmap');
  }
  zoomAt(f, px, py) { // px,py: ホスト内の画面座標
    const { w, h } = this.size(), vw = this.m.w / this.z, vh = vw * h / w;
    const ux = this.cx - vw / 2 + (px / w) * vw, uy = this.cy - vh / 2 + (py / h) * vh;
    const nz = Math.max(1, Math.min(9, this.z * f)); const r = this.z / nz; this.z = nz;
    this.cx = ux + (this.cx - ux) * r; this.cy = uy + (this.cy - uy) * r; this.apply();
  }
  flyTo(cx, cy, z, ms = 650) {
    cancelAnimationFrame(this.anim);
    const a = { cx: this.cx, cy: this.cy, z: this.z }, t0 = performance.now();
    const step = t => {
      const p = Math.min(1, (t - t0) / ms), e = p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
      this.cx = a.cx + (cx - a.cx) * e; this.cy = a.cy + (cy - a.cy) * e; this.z = a.z * Math.pow(z / a.z, e);
      this.apply(); if (p < 1) this.anim = requestAnimationFrame(step);
    };
    this.anim = requestAnimationFrame(step);
  }
  defZoom() { const w = this.host.getBoundingClientRect().width || 800; return this.m.view.zoom * (w < 600 ? 1.9 : 1); }
  reset() { this.flyTo(this.m.view.cx * this.m.w, this.m.view.cy * this.m.h, this.defZoom()); }
  focus(ids, { pad = 1.5, maxZ = 7 } = {}) {
    const pts = this.m.lines.filter(l => ids.includes(l.id)).flatMap(l => l.pts);
    if (!pts.length) return false;
    const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const { w, h } = this.size();
    const bw = Math.max(60, (x1 - x0) * pad), bh = Math.max(60, (y1 - y0) * pad);
    const z = Math.max(1, Math.min(maxZ, this.m.w / Math.max(bw, bh * w / h)));
    this.flyTo((x0 + x1) / 2, (y0 + y1) / 2, z); return true;
  }

  bind() {
    const el = this.host;
    el.addEventListener('click', e => {
      const b = e.target.closest('[data-z]');
      if (b) { const { w, h } = this.size(); if (b.dataset.z === 'in') this.zoomAt(1.5, w / 2, h / 2); else if (b.dataset.z === 'out') this.zoomAt(1 / 1.5, w / 2, h / 2); else this.reset(); }
    });
    el.addEventListener('wheel', e => { e.preventDefault(); const r = el.getBoundingClientRect(); this.zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    el.addEventListener('pointerdown', e => {
      if (e.target.closest('.zoomctl')) return;
      this.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); this.moved = 0; this.down = e.target;
      this.pinch = this.ptrs.size === 2 ? this.pdist() : 0;
    });
    el.addEventListener('pointermove', e => {
      const p = this.ptrs.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p.x, dy = e.clientY - p.y; this.moved += Math.abs(dx) + Math.abs(dy);
      p.x = e.clientX; p.y = e.clientY;
      const { w } = this.size();
      if (this.ptrs.size === 1) { const k = (this.m.w / this.z) / w; this.cx -= dx * k; this.cy -= dy * k; this.apply(); }
      else if (this.ptrs.size === 2) {
        const nd = this.pdist(); if (this.pinch) { const mid = this.pmid(), r = el.getBoundingClientRect(); this.zoomAt(nd / this.pinch, mid.x - r.left, mid.y - r.top); } this.pinch = nd;
      }
    });
    const up = e => {
      const had = this.ptrs.has(e.pointerId); this.ptrs.delete(e.pointerId);
      if (had && this.ptrs.size === 0 && this.moved < 6) {
        const g = (this.down?.closest && this.down.closest('.ln'));
        if (g && this.onPick) this.onPick(g.dataset.id);
      }
      this.pinch = 0;
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', up);
  }
  pdist() { const [a, b] = [...this.ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); }
  pmid() { const [a, b] = [...this.ptrs.values()]; return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
}
