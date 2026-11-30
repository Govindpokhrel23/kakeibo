// =============================================================
// services/gps-tracker.js
// ランニング・ウォーキングをGPSで記録する
//
// ・位置は watchPosition で受け取る（Safariが開いている間だけ動く）
// ・記録中は画面が消えないように Wake Lock を使う
// ・記録中のデータはこまめにiPhoneに保存 → アプリが落ちても続きから再開できる
//
// 点の形： [緯度, 経度, スタートからの秒数, 新しい区間なら1]
//   （一時停止のあとの最初の点は「新しい区間」＝前の点と線でつながない）
// =============================================================
import { exerciseKcal, runningMets, walkingMets } from '../calc.js';

const KEY = 'yaselog:run-active'; // 記録中データの保存場所
const MAX_ACCURACY = 35;  // これより誤差が大きい位置は使わない(m)
const MIN_MOVE = 4;       // これより小さい移動は無視（止まっている時のブレ対策）(m)
const MAX_SPEED = 12;     // これより速い移動はGPSの飛び（秒速12m=時速43km）

let st = null;            // 記録中のデータ（null なら記録していない）
let watchId = null;
let wakeLock = null;
let tickTimer = null;
let lastAccuracy = null;  // 今のGPSの誤差(m)
let lastError = '';
const listeners = new Set();

// -------------------------------------------------------------
// 便利関数
// -------------------------------------------------------------

/** 2点間の距離（m）※地球を球として計算 */
export function haversine(a, b) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2
    + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 歩幅(m)：走る＝身長×0.6、歩く＝身長×0.45（目安） */
export function strideM(height, mode) {
  return (height / 100) * (mode === 'run' ? 0.6 : 0.45);
}

/** 秒 → "12:34" や "1:02:03" */
export function formatTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

const round5 = (n) => Math.round(n * 1e5) / 1e5; // 約1m単位に丸めて容量を節約

// -------------------------------------------------------------
// 状態の取得
// -------------------------------------------------------------
export const isActive = () => !!st;
export const getRun = () => st;
export const getAccuracy = () => lastAccuracy;
export const getError = () => lastError;

/** 画面の更新を受け取る関数を登録（戻り値を呼ぶと解除） */
export function onChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
function emit() {
  listeners.forEach((fn) => fn(st));
}

/** 記録中データを保存（アプリが落ちても再開できるように） */
function persist() {
  try { localStorage.setItem(KEY, JSON.stringify(st)); } catch { /* 容量不足は無視 */ }
}

/** スタートからの経過時間（一時停止中は数えない） */
export function elapsedSec() {
  if (!st) return 0;
  const now = st.paused ? st.pauseStart : Date.now();
  return (now - st.startedAt - st.pausedMs) / 1000;
}

// -------------------------------------------------------------
// 記録の操作
// -------------------------------------------------------------

/** 記録スタート  mode: 'run' | 'walk' */
export function start(mode) {
  if (!('geolocation' in navigator)) throw new Error('このブラウザは位置情報に対応していません');
  st = {
    mode,
    startedAt: Date.now(),
    pausedMs: 0,
    paused: false,
    pauseStart: null,
    newSeg: false,
    distance: 0, // m
    points: [],
  };
  persist();
  begin();
}

/** 前回の記録が残っていたら続きから再開（アプリが落ちた時用） */
export function resumeIfSaved() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return false;
    st = JSON.parse(raw);
    st.newSeg = true; // 落ちていた間は線をつながない
    begin();
    return true;
  } catch {
    return false;
  }
}

/** GPS・画面ON・1秒ごとの更新を開始 */
function begin() {
  lastError = '';
  watchId = navigator.geolocation.watchPosition(onPos, onErr, {
    enableHighAccuracy: true,
    maximumAge: 0,
    timeout: 20000,
  });
  requestWakeLock();
  clearInterval(tickTimer);
  tickTimer = setInterval(emit, 1000); // 時間表示を毎秒更新
  emit();
}

/** 一時停止 */
export function pause() {
  if (!st || st.paused) return;
  st.paused = true;
  st.pauseStart = Date.now();
  persist();
  emit();
}

/** 再開 */
export function resume() {
  if (!st || !st.paused) return;
  st.pausedMs += Date.now() - st.pauseStart;
  st.paused = false;
  st.pauseStart = null;
  st.newSeg = true; // 止まっていた間は線でつながない
  persist();
  emit();
}

/** 終了：記録データを返して後片付け */
export function finish() {
  if (!st) return null;
  if (st.paused) resume();
  const result = { ...st, seconds: Math.round(elapsedSec()) };
  cleanup();
  return result;
}

/** 破棄（保存しない） */
export function discard() {
  cleanup();
}

function cleanup() {
  if (watchId != null) navigator.geolocation.clearWatch(watchId);
  watchId = null;
  clearInterval(tickTimer);
  releaseWakeLock();
  st = null;
  localStorage.removeItem(KEY);
  emit();
}

// -------------------------------------------------------------
// GPSを受け取った時
// -------------------------------------------------------------
function onPos(pos) {
  lastError = '';
  const { latitude, longitude, accuracy } = pos.coords;
  lastAccuracy = Math.round(accuracy);
  if (!st || st.paused) { emit(); return; }
  if (accuracy > MAX_ACCURACY) { emit(); return; } // 誤差が大きい位置は捨てる

  const p = [round5(latitude), round5(longitude), Math.round(elapsedSec())];
  const last = st.points[st.points.length - 1];

  if (!last || st.newSeg) {
    // 最初の点 or 一時停止のあと → 線をつながない
    if (last) p.push(1);
    st.newSeg = false;
  } else {
    const d = haversine(last, p);
    const dt = Math.max(1, p[2] - last[2]);
    if (d < MIN_MOVE) { emit(); return; }  // ほぼ動いていない
    if (d / dt > MAX_SPEED) { emit(); return; } // GPSが飛んだ
    st.distance += d;
  }
  st.points.push(p);
  persist();
  emit();
}

function onErr(err) {
  lastError = err.code === 1
    ? '位置情報が許可されていません（設定 → Safari → 位置情報 → 許可）'
    : 'GPSを探しています…（空が見える場所だと早いです）';
  emit();
}

// -------------------------------------------------------------
// 画面を消さない（Wake Lock：iOS 16.4以降）
// -------------------------------------------------------------
async function requestWakeLock() {
  try {
    if ('wakeLock' in navigator && !wakeLock) {
      wakeLock = await navigator.wakeLock.request('screen');
      wakeLock.addEventListener('release', () => { wakeLock = null; });
    }
  } catch { /* 対応していない時は何もしない */ }
}
function releaseWakeLock() {
  wakeLock?.release().catch(() => {});
  wakeLock = null;
}
// アプリに戻ってきた時、記録中なら画面ONをかけ直す
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && st) requestWakeLock();
});

// -------------------------------------------------------------
// 数字のまとめ
// -------------------------------------------------------------

/** 記録中・記録後の数字（時間・距離・ペース・kcal・歩数） */
export function calcStats({ seconds, distance, mode }, { height, weight }) {
  const km = distance / 1000;
  const kmh = seconds > 0 ? km / (seconds / 3600) : 0;
  // 信号待ちなどで遅くなっても、最低の速さのMETsで計算
  const mets = mode === 'run' ? runningMets(Math.max(kmh, 6.4)) : walkingMets(Math.max(kmh, 3.2));
  return {
    seconds,
    km,
    kmh,
    paceSec: km > 0.01 ? seconds / km : 0,
    kcal: Math.round(exerciseKcal(mets, weight, seconds / 60)),
    steps: Math.round(distance / strideM(height, mode)),
  };
}

/**
 * 1kmごとのラップ
 * @returns [{km, lat, lng, lapSec, totalSec, steps}]
 */
export function computeSplits(points, mode, height) {
  const out = [];
  let total = 0;
  let next = 1000;
  let lastSplitSec = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    if (b[3]) continue; // 一時停止の切れ目
    const d = haversine(a, b);
    while (total + d >= next) {
      // 区間の中で1kmをこえた場所と時間を比例で出す
      const r = (next - total) / d;
      const sec = a[2] + (b[2] - a[2]) * r;
      out.push({
        km: next / 1000,
        lat: a[0] + (b[0] - a[0]) * r,
        lng: a[1] + (b[1] - a[1]) * r,
        lapSec: sec - lastSplitSec,
        totalSec: sec,
        steps: Math.round(1000 / strideM(height, mode)),
      });
      lastSplitSec = sec;
      next += 1000;
    }
    total += d;
  }
  return out;
}

/** ルート上の i 番目の点までの距離(m) */
export function distanceUntil(points, idx) {
  let total = 0;
  for (let i = 1; i <= idx && i < points.length; i++) {
    if (!points[i][3]) total += haversine(points[i - 1], points[i]);
  }
  return total;
}
