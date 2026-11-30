// =============================================================
// components/charts.js
// グラフ（ライブラリを使わずSVGで描く → オフラインでも動く）
// =============================================================

const W = 340; // グラフの横幅（viewBox）
const H = 180; // 高さ
const P = { l: 36, r: 10, t: 14, b: 22 }; // 余白

/**
 * 体重の折れ線グラフ
 * @param points [{label:'11/30', v:70.2|null}, ...]
 * @param goal   目標体重（点線で表示）
 */
export function lineChart(points, { goal = null } = {}) {
  const vals = points.filter((p) => p.v != null).map((p) => p.v);
  if (!vals.length) return '<div class="empty">まだ体重の記録がありません</div>';

  // 縦の範囲を決める（目標が近ければ一緒に入れる）
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  const showGoal = goal != null && goal >= min - 3 && goal <= max + 3;
  if (showGoal) { min = Math.min(min, goal); max = Math.max(max, goal); }
  if (max - min < 1) { min -= 0.5; max += 0.5; }
  const pad = (max - min) * 0.12;
  min -= pad; max += pad;

  const x = (i) => P.l + ((W - P.l - P.r) * i) / Math.max(1, points.length - 1);
  const y = (v) => P.t + (H - P.t - P.b) * (1 - (v - min) / (max - min));

  // 横線と目盛り（4本）
  let grid = '';
  for (let i = 0; i <= 3; i++) {
    const v = min + ((max - min) * i) / 3;
    grid += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="grid"/>
             <text x="${P.l - 4}" y="${y(v) + 3}" class="axis" text-anchor="end">${v.toFixed(1)}</text>`;
  }
  // 線（記録が無い日は飛ばしてつなぐ）
  const pts = points.map((p, i) => (p.v != null ? [x(i), y(p.v)] : null)).filter(Boolean);
  const path = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const dots = pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="3" class="dot"/>`).join('');
  const goalLine = showGoal
    ? `<line x1="${P.l}" x2="${W - P.r}" y1="${y(goal)}" y2="${y(goal)}" class="goal"/>
       <text x="${W - P.r}" y="${y(goal) - 4}" class="axis goal-t" text-anchor="end">目標 ${goal}kg</text>`
    : '';
  // 下の日付（最初・真ん中・最後）
  const idx = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const labels = idx.map((i) => `<text x="${x(i)}" y="${H - 6}" class="axis" text-anchor="middle">${points[i].label}</text>`).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart">${grid}${goalLine}<path d="${path}" class="line"/>${dots}${labels}</svg>`;
}

/**
 * 収支の棒グラフ（マイナス=痩せる=緑で下向き、プラス=赤で上向き）
 * @param items [{label:'11/30', v:-350|null}, ...]
 */
export function balanceBars(items) {
  const vals = items.filter((i) => i.v != null).map((i) => Math.abs(i.v));
  if (!vals.length) return '<div class="empty">まだ食事の記録がありません</div>';
  const maxAbs = Math.max(300, ...vals);
  const mid = P.t + (H - P.t - P.b) / 2; // 0kcalの線
  const half = (H - P.t - P.b) / 2;
  const bw = (W - P.l - P.r) / items.length;

  const bars = items.map((it, i) => {
    const bx = P.l + bw * i + bw * 0.18;
    const w = bw * 0.64;
    let bar = '';
    if (it.v != null) {
      const h = (Math.abs(it.v) / maxAbs) * half;
      const by = it.v < 0 ? mid : mid - h;
      bar = `<rect x="${bx}" y="${by}" width="${w}" height="${Math.max(1, h)}" rx="2" class="${it.v < 0 ? 'bar-good' : 'bar-bad'}"/>`;
    }
    // 日付は2日おきに表示
    const label = i % 2 === items.length % 2 ? '' : `<text x="${bx + w / 2}" y="${H - 6}" class="axis" text-anchor="middle">${it.label}</text>`;
    return bar + label;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" class="chart">
    <text x="${P.l - 4}" y="${P.t + 6}" class="axis" text-anchor="end">+${maxAbs}</text>
    <text x="${P.l - 4}" y="${mid + 3}" class="axis" text-anchor="end">0</text>
    <text x="${P.l - 4}" y="${H - P.b}" class="axis" text-anchor="end">-${maxAbs}</text>
    <line x1="${P.l}" x2="${W - P.r}" y1="${mid}" y2="${mid}" class="zero"/>
    ${bars}
  </svg>`;
}
