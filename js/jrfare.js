// JR東日本の普通運賃(2026-03-14改定後の幹線A表)。営業キロデータは外部JSON(jr-km.json)から読む。
// 「電車特定区間・山手線内」の運賃区分は同改定で廃止され幹線へ統合されたため、
// 旧電車特定区間表は適用しない(例: 中野⇔北千住 きっぷは旧410円ではなく現行440円)。
// 未対応(null): 401km以上 / 地方交通線のみ・10km以下(B表未収録) / 駅がデータにない
// 101km以上は JR東日本公式「普通旅客運賃【幹線】」表(2026-03-14改定、
// 運賃改定特設サイト)で確認した値。101km以上はICときっぷが同額(同表・補足資料)。
//
// 最安経路ルール(2026-12-13 きっぷナビ運営からの補足で一般化):
// - きっぷ: 大都市近郊区間内のみの普通乗車券は、実際に乗る経路にかかわらず
//   最も安くなる経路で計算できる(JR東日本「運賃計算の特例」)。
//   ここでは東京近郊区間の主要線区(SUBURBAN_LINES)内でのJR最短経路で計算する。
// - IC: 乗車駅・降車駅が他社と改札を共有している駅(SHARED_GATE)の場合、
//   JR線のみ乗車しても他社線経由を含めた最安経路で精算される
//   (JR東日本 Suica自動精算ルール7。例: 中野⇔津田沼は東西線中野〜西船橋
//   324円 + JR西船橋〜津田沼209円 = 533円)。
//   他社運賃は呼び出し側が渡す運賃表(ODPT fares.json由来)で評価する。
const A = [[3, 155, 160], [6, 199, 200], [10, 209, 210], [15, 253, 260], [20, 341, 350], [25, 440, 440], [30, 528, 530], [35, 616, 620], [40, 715, 720],
[45, 803, 810], [50, 902, 910], [60, 1034, 1040], [70, 1221, 1230], [80, 1408, 1410], [90, 1595, 1600], [100, 1782, 1790],
[120, 2090, 2090], [140, 2420, 2420], [160, 2750, 2750], [180, 3190, 3190], [200, 3520, 3520],
[220, 3850, 3850], [240, 4180, 4180], [260, 4620, 4620], [280, 5060, 5060], [300, 5390, 5390],
[320, 5720, 5720], [340, 5940, 5940], [360, 6270, 6270], [380, 6600, 6600], [400, 6930, 6930]];
export const norm = s => String(s).normalize('NFKC').replace(/^[（(].*?[）)]/, '').replace(/[〈〉()（）]/g, '').replace(/ヶ/g, 'ケ').replace(/駅$/, '').trim();

// 東京近郊区間の主要線区(jr-km.jsonの路線名)。最短経路探索をこの範囲に限ることで、
// 全国の同名駅(例: 武蔵野線の三郷と大和路線の三郷)への「ワープ」を防ぎ、
// 大都市近郊区間の特例が効く範囲だけに最安計算を適用する。
const SUBURBAN_LINES = new Set(['赤羽線', '青梅線', '五日市線', '川越線', '京葉線', '常磐線', '総武本線', '総武本線２',
  '外房線', '内房線', '東金線', '成田線', '成田線２', '成田線３', '鹿島線', '久留里線', '高崎線', '中央本線', '中央本線２',
  '東海道本線', '東北本線', '東北本線４', '南武線', '根岸線', '品鶴線', '山手線', '武蔵野線', '横須賀線', '横浜線',
  '鶴見線', '鶴見線２', '鶴見線３', '相模線', '八高線', '伊東線', '両毛線', '水戸線']);
// 路線名だけでは範囲が広すぎる線区の近郊区間境界(旅客営業規則の大都市近郊区間。
// 東海道本線は熱海まで、東北本線は黒磯まで、中央本線は塩尻まで、常磐線は浪江まで)。
// 境界の外の駅を両端・経由に含む最短経路で特例計算すると、区間外の乗車
// (例: 中央線経由で東京→名古屋)まで最安経路運賃になってしまうため、
// 探索グラフの辺自体を境界内に切り、両端が境界内のときだけ特例を適用する。
const SUBURBAN_RANGE = { '東海道本線': ['東京', '熱海'], '東北本線': ['東京', '黒磯'],
  '中央本線': ['東京', '塩尻'], '常磐線': ['日暮里', '浪江'], '鹿島線': ['香取', '鹿島神宮'] };

// JR東日本と他社が改札を共有している駅 -> 比較対象になる他社の会社key
// (fares.jsonの会社key。西船橋・中野・北千住・綾瀬は東京メトロとの共用)
const SHARED_GATE = new Map([['中野', 'tm'], ['西船橋', 'tm'], ['北千住', 'tm'], ['綾瀬', 'tm'],
  ['八丁畷', 'keikyu'], ['小川町', 'tobu'], ['寄居', 'tobu']]);

export function indexFare(d) {
  const st = new Map(); // 駅名 -> [{line, e, g, cls}]
  const adj = new Map(); // 駅名 -> [{to, conv, eig, local}] (SUBURBAN_LINESのみ、単位: 0.1km)
  const addEdge = (a, b, conv, eig, local) => { if (!adj.has(a)) adj.set(a, []); adj.get(a).push({ to: b, conv, eig, local }); };
  for (const [ln, v] of Object.entries(d.lines)) {
    for (const [n, e, g] of v.st) { const k = norm(n); if (!st.has(k)) st.set(k, []); st.get(k).push({ ln, e, g, cls: v.cls }); }
    if (!SUBURBAN_LINES.has(ln)) continue;
    // 近郊区間境界のある線区は、境界駅の間の辺だけを探索グラフに入れる
    let lo = 0, hi = v.st.length - 1;
    const range = SUBURBAN_RANGE[ln];
    if (range) {
      const ia = v.st.findIndex(s => norm(s[0]) === range[0]), ib = v.st.findIndex(s => norm(s[0]) === range[1]);
      if (ia >= 0 && ib >= 0) { lo = Math.min(ia, ib); hi = Math.max(ia, ib); }
    }
    for (let i = lo; i < hi; i++) {
      const [n1, e1, g1] = v.st[i], [n2, e2, g2] = v.st[i + 1];
      const eig = Math.abs(e1 - e2), local = v.cls === '地方交通線';
      const conv = local ? (g1 != null && g2 != null ? Math.abs(g1 - g2) : null) : eig;
      if (conv == null) continue;
      addEdge(norm(n1), norm(n2), conv, eig, local);
      addEdge(norm(n2), norm(n1), conv, eig, local);
    }
  }
  const sp = new Map(d.special.map(([f, t, y]) => [`${norm(f)}|${norm(t)}`, y]));
  return { st, sp, adj, distCache: new Map() };
}

function fareForKm(convTenths, local, anyMain) {
  const cKm = Math.ceil(convTenths / 10);
  if (local && (!anyMain || cKm <= 10)) return null; // B表は未収録
  if (cKm > 400 || cKm < 1) return null;
  const row = A.find(r => cKm <= r[0]);
  return { ticket: row[2], ic: row[1], km: cKm };
}

// 表示経路そのままのキロ数から運賃を出す(従来の計算)
function displayedFare(ix, p) {
  let eig = 0, conv = 0, local = false, anyMain = false;
  for (let i = 0; i + 1 < p.length; i++) {
    const a = ix.st.get(p[i]), b = ix.st.get(p[i + 1]); if (!a || !b) return null;
    let best = null;
    for (const x of a) for (const y of b) if (x.ln === y.ln && (!best || Math.abs(x.e - y.e) < best.d)) best = { d: Math.abs(x.e - y.e), g: x.g != null && y.g != null ? Math.abs(x.g - y.g) : null, cls: x.cls };
    if (!best) return null;
    eig += best.d;
    if (best.cls === '地方交通線') { local = true; if (best.g == null) return null; conv += best.g; } else { anyMain = true; conv += best.d; }
  }
  const f = fareForKm(conv, local, anyMain);
  return f && { ...f, eigyo: Math.ceil(eig / 10), convTenths: conv };
}

// JR最短経路(換算キロ最小)。始点ごとに結果をキャッシュする。
function shortestFrom(ix, src) {
  if (ix.distCache.has(src)) return ix.distCache.get(src);
  const dist = new Map([[src, { conv: 0, eig: 0, local: false, anyMain: false }]]);
  const heap = [[0, src]];
  const push = (d, n) => { heap.push([d, n]); let i = heap.length - 1; while (i > 0) { const par = (i - 1) >> 1; if (heap[par][0] <= heap[i][0]) break; [heap[par], heap[i]] = [heap[i], heap[par]]; i = par; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  while (heap.length) {
    const [d, u] = pop(), cur = dist.get(u);
    if (!cur || d !== cur.conv) continue;
    for (const e of ix.adj.get(u) || []) {
      const nd = d + e.conv, old = dist.get(e.to);
      if (!old || nd < old.conv) {
        dist.set(e.to, { conv: nd, eig: cur.eig + e.eig, local: cur.local || e.local, anyMain: cur.anyMain || !e.local });
        push(nd, e.to);
      }
    }
  }
  ix.distCache.set(src, dist);
  return dist;
}

function shortestFare(ix, from, to) {
  const r = shortestFrom(ix, from).get(to);
  if (!r || r.conv === 0) return null;
  const f = fareForKm(r.conv, r.local, r.anyMain);
  return f && { ...f, eigyo: Math.ceil(r.eig / 10), convTenths: r.conv };
}

// 他社運賃表 {会社key: Map<'駅A|駅B', [きっぷ, IC]>} から、
// 改札共用駅を起点とする候補だけを抜き出してキャッシュする(表は1万件規模のため)
const altIndexCache = new WeakMap();
function altCandidates(alt, co, endpoint) {
  const m = alt?.[co];
  if (!m) return null;
  let byCo = altIndexCache.get(m);
  if (!byCo) {
    byCo = new Map();
    const entries = m instanceof Map ? m.entries() : Object.entries(m);
    for (const [key, v] of entries) {
      if (v?.[1] == null) continue;
      const [a, b] = key.split('|').map(norm);
      for (const [from, to] of [[a, b], [b, a]]) {
        if (!SHARED_GATE.has(from)) continue;
        if (!byCo.has(from)) byCo.set(from, []);
        byCo.get(from).push([to, v[1]]);
      }
    }
    altIndexCache.set(m, byCo);
  }
  return byCo.get(endpoint) || [];
}

// 改札共用駅発着のIC最安候補: 他社線のみ / 他社線+JR / JR+他社線 の分割精算
function sharedGateIc(ix, from, to, alt) {
  let best = null;
  const consider = v => { if (v != null && (best == null || v < best)) best = v; };
  for (const [endpoint, other] of [[from, to], [to, from]]) {
    const co = SHARED_GATE.get(endpoint);
    if (!co) continue;
    const cands = altCandidates(alt, co, endpoint);
    if (!cands) continue;
    // 他社線 endpoint〜S + JR S〜other の分割候補(例: 中野〜西船橋324 + 西船橋〜津田沼209)。
    // Sが終点そのものなら他社線のみで完結する候補(例: 中野⇔北千住 メトロ293円)
    const jrDist = shortestFrom(ix, other);
    for (const [s, ic] of cands) {
      if (s === other) { consider(ic); continue; }
      const jr = jrDist.get(s);
      if (!jr || jr.conv === 0) continue;
      const jf = fareForKm(jr.conv, jr.local, jr.anyMain);
      if (jf) consider(ic + jf.ic);
    }
  }
  return best;
}

// alt: 他社運賃表 {会社key: Map} (省略可。省略時はJR最短経路のみで計算)
export function fare(ix, path, alt = null) {
  const p = path.map(norm).filter((n, i, a) => i === 0 || n !== a[i - 1]);
  if (p.length < 2) return null;
  const from = p[0], to = p[p.length - 1];
  const disp = displayedFare(ix, p);
  const short = shortestFare(ix, from, to);
  const sp = ix.sp.get(`${from}|${to}`) ?? ix.sp.get(`${to}|${from}`);
  if (!disp && !short && !sp) return null;
  // きっぷ: 表示経路 / JR最短経路 / 特定運賃 の最安
  const tickets = [disp?.ticket, short?.ticket, sp].filter(v => v != null);
  // 特定運賃のIC額はデータに無い(jr-km.jsonのspecialはきっぷ額のみ)。
  // 公式の特定区間表ではIC額も設定され、きっぷ額が幹線A表の額と一致する場合は
  // その行のIC額になる(例: 新宿⇔高尾 720/715)。A表に無い額はきっぷ額を上限として
  // 使う(2026-03-14改定できっぷはICの10円切り上げに統一され、IC>きっぷにはならない。
  // 実際より最大9円高く出る可能性は残る)。これが無いと新宿⇔高尾でIC803円
  // (距離帯の額)がきっぷ720円より高く表示されていた(2027-01-02運賃監査)。
  const spIc = sp == null ? null : (A.find(r => r[2] === sp)?.[1] ?? sp);
  // IC: 表示経路 / JR最短経路 / 特定運賃 / 改札共用駅の他社経由分割 の最安
  const ics = [disp?.ic, short?.ic, spIc, sharedGateIc(ix, from, to, alt)].filter(v => v != null);
  return {
    ticket: Math.min(...tickets),
    ic: ics.length ? Math.min(...ics) : null,
    km: short?.km ?? disp?.km ?? null,
    eigyo: short?.eigyo ?? disp?.eigyo ?? null,
    special: sp != null && sp <= Math.min(...tickets),
  };
}
