// =============================================================
// services/gpx-import.js
// GPXファイル（他のアプリで記録したルート）を読み込んで、運動として保存する
//
// 使い方の流れ：
//   無料アプリ「Open GPX Tracker」などで記録（画面OFF・動画を見ながらでもOK）
//   → 共有 →「"ファイル"に保存」
//   → 筋トレの「📂 GPXを読み込む」でそのファイルを選ぶ
//
// 点の形は GPS記録と同じ： [緯度, 経度, スタートからの秒数, 新しい区間なら1]
// =============================================================
import { haversine, calcStats, formatTime } from './gps-tracker.js';
import { getData, getDay, updateDay } from '../storage.js';
import { getWeightOn } from '../calc.js';
import { uid, todayStr, fmt } from '../utils.js';

const MIN_MOVE = 4;        // これより小さい移動は捨てる（止まっている時のブレ・容量節約）(m)
const MAX_SPEED = 12;      // これより速い移動はGPSの飛び（秒速12m）
const RUN_KMH = 7;         // 平均がこれ以上なら「走る」と判定
const FALLBACK_KMH = 5;    // 時刻が入っていないGPXの時の仮の速さ

/**
 * GPXの文字 → 点のリストと開始時刻
 * @returns {{points:Array, start:Date|null, seconds:number, distance:number}}
 */
export function parseGpx(text) {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.querySelector('parsererror')) throw new Error('GPXファイルを読めませんでした');

  // trkseg（区間）ごとに点を集める。無ければ rtept / wpt も使う
  let segs = [...doc.getElementsByTagName('trkseg')].map((s) => [...s.getElementsByTagName('trkpt')]);
  if (!segs.some((s) => s.length)) segs = [[...doc.getElementsByTagName('rtept')]];
  if (!segs.some((s) => s.length)) throw new Error('GPXの中にルートがありません');

  const points = [];
  let start = null;
  let sec = 0;        // 動いていた合計秒数（区間の間の休みは数えない）
  let distance = 0;   // 合計距離(m)

  segs.forEach((seg) => {
    let prev = null;  // この区間の1つ前に使った点
    seg.forEach((pt) => {
      const lat = parseFloat(pt.getAttribute('lat'));
      const lng = parseFloat(pt.getAttribute('lon'));
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;
      const tEl = pt.getElementsByTagName('time')[0];
      const t = tEl ? new Date(tEl.textContent.trim()) : null;
      const time = t && !isNaN(t) ? t : null;
      if (!start && time) start = time;

      const cur = [lat, lng];
      if (!prev) {
        // 区間の最初の点（2区間目以降は「新しい区間」の印を付ける）
        points.push([round5(lat), round5(lng), Math.round(sec), points.length ? 1 : 0]);
        prev = { p: cur, time };
        return;
      }

      const d = haversine(prev.p, cur);
      if (d < MIN_MOVE) return; // ほぼ動いていない
      // 経過秒：時刻があれば時刻の差、無ければ仮の速さから計算
      const dt = time && prev.time ? (time - prev.time) / 1000 : d / (FALLBACK_KMH / 3.6);
      if (dt <= 0 || d / dt > MAX_SPEED) return; // GPSの飛び

      sec += dt;
      distance += d;
      points.push([round5(lat), round5(lng), Math.round(sec), 0]);
      prev = { p: cur, time };
    });
  });

  if (points.length < 2) throw new Error('ルートの点が少なすぎます');
  return { points, start, seconds: Math.round(sec), distance };
}

/** ファイルを読んで、その日の運動として保存する → 保存した記録を返す */
export async function importGpxFile(file) {
  const g = parseGpx(await file.text());

  // 日付：GPXの開始時刻の日（無ければ今日）
  const date = g.start ? todayStr(g.start) : todayStr();
  const startKey = g.start ? g.start.toISOString() : `${file.name}:${file.size}`;

  // 同じルートを2回入れない（開始時刻で判定）
  if (getDay(date).exercises.some((x) => x.gpxStart === startKey)) {
    throw new Error('このルートはもう読み込んであります');
  }

  // 平均の速さで「走る / 歩く」を決める
  const kmh = g.seconds ? (g.distance / 1000) / (g.seconds / 3600) : 0;
  const mode = kmh >= RUN_KMH ? 'run' : 'walk';

  const { profile } = getData();
  const s = calcStats({ seconds: g.seconds, distance: g.distance, mode }, { ...profile, weight: getWeightOn(date) });
  const startText = g.start ? `${g.start.getHours()}:${String(g.start.getMinutes()).padStart(2, '0')}〜` : '';

  const entry = {
    id: uid(),
    name: mode === 'run' ? '🏃 ランニング（GPX）' : '🚶 ウォーキング（GPX）',
    detail: `${startText}${s.km.toFixed(2)}km・${formatTime(g.seconds)}・約${fmt(s.steps)}歩`,
    minutes: Math.round(g.seconds / 60),
    seconds: g.seconds,
    kcal: s.kcal,
    mode,
    distance: Math.round(s.km * 100) / 100, // km
    steps: s.steps,
    route: g.points,
    gpxStart: startKey, // 二重登録チェック用
    phone: true,        // iPhoneの消費カロリーにも入っている運動（二重計算しないため）
  };
  updateDay(date, (d) => d.exercises.push(entry));
  return { date, entry };
}

const round5 = (n) => Math.round(n * 1e5) / 1e5; // 約1m単位に丸めて容量を節約
