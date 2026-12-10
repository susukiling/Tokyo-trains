// JR東日本の普通運賃(2026-03-14改定後の幹線A表)。営業キロデータは外部JSON(jr-km.json)から読む。
// 未対応(null): 101km以上 / 地方交通線のみ・10km以下(B表未収録) / 駅がデータにない
const A = [[3, 155, 160], [6, 199, 200], [10, 209, 210], [15, 253, 260], [20, 341, 350], [25, 440, 440], [30, 528, 530], [35, 616, 620], [40, 715, 720],
[45, 803, 810], [50, 902, 910], [60, 1034, 1040], [70, 1221, 1230], [80, 1408, 1410], [90, 1595, 1600], [100, 1782, 1790]];
export const norm = s => String(s).replace(/^[（(].*?[）)]/, '').replace(/[〈〉()（）]/g, '').replace(/ヶ/g, 'ケ').replace(/駅$/, '').trim();

export function indexFare(d) {
  const st = new Map(); // 駅名 -> [{line, e, g, cls}]
  for (const [ln, v] of Object.entries(d.lines)) for (const [n, e, g] of v.st) { const k = norm(n); if (!st.has(k)) st.set(k, []); st.get(k).push({ ln, e, g, cls: v.cls }); }
  const sp = new Map(d.special.map(([f, t, y]) => [`${norm(f)}|${norm(t)}`, y]));
  return { st, sp };
}

// 個別の運賃上書き(始発駅・終着駅の組で決まるもの)。
// 中野⇔津田沼: きっぷはJR最短経路(中央・総武各駅停車経由38.3km)基準で720円。
// ICは中野が東京メトロとの改札共用駅のため、実際の経路にかかわらず最安経路
// (メトロ東西線 中野〜西船橋 + JR 西船橋〜津田沼)で精算され533円になる
// (JR東日本のIC運賃計算ルール。2026-12-09 きっぷナビ運営からの指摘で確認)。
// jr-km.jsonは生成データなので、再生成で消えないようコード側に置く。
const OVERRIDE = new Map([['中野|津田沼', { ticket: 720, ic: 533 }], ['津田沼|中野', { ticket: 720, ic: 533 }]]);

export function fare(ix, path) {
  const p = path.map(norm).filter((n, i, a) => i === 0 || n !== a[i - 1]);
  if (p.length < 2) return null;
  const ov = OVERRIDE.get(`${p[0]}|${p[p.length - 1]}`);
  if (ov) return { ...ov, km: null, special: true };
  const sp = ix.sp.get(`${p[0]}|${p[p.length - 1]}`) ?? ix.sp.get(`${p[p.length - 1]}|${p[0]}`);
  if (sp) return { ticket: sp, ic: null, km: null, special: true };
  let eig = 0, conv = 0, local = false, anyMain = false;
  for (let i = 0; i + 1 < p.length; i++) {
    const a = ix.st.get(p[i]), b = ix.st.get(p[i + 1]); if (!a || !b) return null;
    let best = null;
    for (const x of a) for (const y of b) if (x.ln === y.ln && (!best || Math.abs(x.e - y.e) < best.d)) best = { d: Math.abs(x.e - y.e), g: x.g != null && y.g != null ? Math.abs(x.g - y.g) : null, cls: x.cls };
    if (!best) return null;
    eig += best.d;
    if (best.cls === '地方交通線') { local = true; if (best.g == null) return null; conv += best.g; } else { anyMain = true; conv += best.d; }
  }
  const eKm = Math.ceil(eig / 10), cKm = Math.ceil(conv / 10);
  if (local && (!anyMain || cKm <= 10)) return null; // B表は未収録
  if (cKm > 100 || cKm < 1) return null;
  const row = A.find(r => cKm <= r[0]);
  return { ticket: row[2], ic: row[1], km: cKm, eigyo: eKm };
}
