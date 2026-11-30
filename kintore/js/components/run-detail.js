// =============================================================
// components/run-detail.js
// 記録したラン・ウォークの「地図＋1kmごとのラップ」を見るシート
// =============================================================
import { openSheet } from '../ui.js';
import { createMap, drawRoute, fitRoute } from '../services/map.js';
import {
  computeSplits, formatTime, distanceUntil, strideM,
} from '../services/gps-tracker.js';
import { getData } from '../storage.js';
import { esc, fmt } from '../utils.js';

/**
 * 線をタップした時の説明文（その時の時間・距離・歩数）
 * 「それがあった時間に何歩か」が分かるようにする
 */
export function pointText(points, idx, mode, height) {
  const p = points[idx];
  const m = distanceUntil(points, idx);
  return `<b>スタートから ${formatTime(p[2])}</b><br>${(m / 1000).toFixed(2)} km ・ 約${fmt(m / strideM(height, mode))}歩`;
}

/** 1kmラップの説明文 */
export function splitText(s) {
  return `<b>${s.km}km地点</b><br>この1km ${formatTime(s.lapSec)}<br>合計 ${formatTime(s.totalSec)} ・ 約${fmt(s.steps)}歩/km`;
}

/** シートを開く  entry = 保存した運動の記録 */
export function openRunDetail(entry) {
  const { height } = getData().profile;
  const pts = entry.route || [];
  const splits = computeSplits(pts, entry.mode, height);

  const sheet = openSheet(`
    <h3 class="sheet-title">${esc(entry.name)}</h3>
    <div class="run-map detail" id="detail-map"><div class="map-loading">地図を読み込み中…</div></div>
    <p class="muted small center">赤い線をタップすると、その時の時間と歩数が出ます</p>
    <div class="stats3 card">
      <div><div class="label">距離</div><div class="num">${(entry.distance || 0).toFixed(2)}<small>km</small></div></div>
      <div><div class="label">時間</div><div class="num">${formatTime(entry.seconds || entry.minutes * 60)}</div></div>
      <div><div class="label">歩数(目安)</div><div class="num">${fmt(entry.steps || 0)}</div></div>
    </div>
    ${splits.length ? `
      <h3>1kmごとのラップ</h3>
      ${splits.map((s) => `
        <div class="kv"><span>${s.km}km</span><span>${formatTime(s.lapSec)}（合計 ${formatTime(s.totalSec)}）</span></div>`).join('')}` : ''}
  `);

  // シートが出きってから地図を作る（大きさが決まってから）
  setTimeout(async () => {
    const box = sheet.querySelector('#detail-map');
    if (!box) return;
    try {
      const map = await createMap(box, pts[0] ? [pts[0][0], pts[0][1]] : undefined);
      drawRoute(map, pts, {
        splits,
        splitText,
        describe: (i) => pointText(pts, i, entry.mode, height),
      });
      fitRoute(map, pts);
    } catch (e) {
      box.innerHTML = `<div class="map-loading">${esc(e.message)}</div>`;
    }
  }, 300);
}
