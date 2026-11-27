// 平行オフセット(マイター結合)。進行方向に対して d>0 は左法線側(画面座標ではy下向き)。
export const offset = (pts, d) => {
  if (!d || pts.length < 2) return pts;
  const unit = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; return [-dy / l, dx / l]; };
  return pts.map((p, i) => {
    const n1 = i > 0 ? unit(pts[i - 1], p) : unit(p, pts[i + 1]);
    const n2 = i < pts.length - 1 ? unit(p, pts[i + 1]) : n1;
    const k = 1 + n1[0] * n2[0] + n1[1] * n2[1];
    const m = k < 0.35 ? n1 : [(n1[0] + n2[0]) / k, (n1[1] + n2[1]) / k];
    return [p[0] + m[0] * d, p[1] + m[1] * d];
  });
};
