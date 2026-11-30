// =============================================================
// views/run.js
// GPSでラン・ウォークを記録する画面
// 地図に走った道が赤く光る線で出て、時間・距離・ペース・kcal・歩数が毎秒更新
// =============================================================
import * as T from '../services/gps-tracker.js';
import { createMap, drawRoute } from '../services/map.js';
import { splitText, pointText, openRunDetail } from '../components/run-detail.js';
import { getData, updateDay } from '../storage.js';
import { getWeightOn } from '../calc.js';
import { state } from '../state.js';
import { go } from '../router.js';
import { toast } from '../ui.js';
import { esc, fmt, uid, todayStr } from '../utils.js';

// この画面だけの状態
let map = null;
let routeLayer = null;
let drawnLen = -1;    // 地図に描いた点の数（増えた時だけ描き直す）
let unsub = null;
let mode = 'run';     // スタート前に選ぶ 'run' | 'walk'

export function renderRun(el) {
  // 前回の画面の後片付け
  unsub?.();
  try { map?.remove(); } catch { /* もう消えている */ }
  map = null; routeLayer = null; drawnLen = -1;

  el.innerHTML = `
    <div class="run-map" id="run-map"><div class="map-loading">地図を読み込み中…</div></div>

    <div class="seg two" id="mode-seg"></div>

    <section class="card run-stats">
      <div class="big-time" id="r-time">0:00</div>
      <div class="stats3">
        <div><div class="label">距離</div><div class="num" id="r-km">0.00</div><small>km</small></div>
        <div><div class="label">ペース</div><div class="num" id="r-pace">--</div><small>/km</small></div>
        <div><div class="label">消費</div><div class="num" id="r-kcal">0</div><small>kcal</small></div>
      </div>
      <div class="stats3 sub-stats">
        <div><div class="label">歩数(目安)</div><div id="r-steps">0</div></div>
        <div><div class="label">平均時速</div><div id="r-kmh">0.0</div></div>
        <div><div class="label">GPS誤差</div><div id="r-acc">--</div></div>
      </div>
    </section>

    <div id="r-msg" class="notice" hidden></div>
    <div id="r-btns" class="run-btns"></div>
    <p class="muted small">⚠️ 画面を消すとGPSが止まります。記録中は画面がつきっぱなしになります（消えてしまう時は 設定 → 画面表示と明るさ → 自動ロック を「なし」に）</p>
  `;

  setupMap(el);
  update(el);

  // GPS・時間が変わるたびに更新（他の画面に移ったら止める）
  unsub = T.onChange(() => {
    if (state.tab !== 'run') { unsub?.(); unsub = null; return; }
    update(el);
  });

  // ---- ボタン ----
  el.onclick = (e) => {
    const m = e.target.closest('[data-mode]');
    if (m && !T.isActive()) { mode = m.dataset.mode; update(el); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (!act) return;

    if (act === 'start') {
      try { T.start(mode); } catch (err) { toast(err.message); }
    }
    if (act === 'pause') T.pause();
    if (act === 'resume') T.resume();
    if (act === 'finish') finishRun();
    if (act === 'discard' && confirm('この記録を捨てますか？')) { T.discard(); toast('記録を捨てました'); }
  };
}

/** 地図をつくって、今いる場所を表示 */
async function setupMap(el) {
  const box = el.querySelector('#run-map');
  try {
    const m = await createMap(box);
    if (!box.isConnected) { m.remove(); return; } // 待っている間に画面が変わった
    map = m;
    // まだ記録していない時は、今の場所に地図を合わせる
    if (!T.isActive() || !T.getRun().points.length) {
      navigator.geolocation?.getCurrentPosition(
        (pos) => map?.setView([pos.coords.latitude, pos.coords.longitude], 17),
        () => {},
        { enableHighAccuracy: true, timeout: 10000 },
      );
    }
    update(el);
  } catch (err) {
    box.innerHTML = `<div class="map-loading">${esc(err.message)}</div>`;
  }
}

/** 数字・ボタン・地図を最新にする */
function update(el) {
  const run = T.getRun();
  const active = !!run;
  const { profile } = getData();
  const weight = getWeightOn(todayStr());
  const curMode = active ? run.mode : mode;

  // ---- 走る／歩くの切り替え（記録中は変えられない） ----
  el.querySelector('#mode-seg').innerHTML = ['run', 'walk'].map((m) => `
    <button data-mode="${m}" class="${m === curMode ? 'active' : ''}" ${active ? 'disabled' : ''}>
      ${m === 'run' ? '🏃 走る' : '🚶 歩く'}</button>`).join('');

  // ---- 数字 ----
  const s = T.calcStats({ seconds: T.elapsedSec(), distance: run?.distance || 0, mode: curMode }, { ...profile, weight });
  el.querySelector('#r-time').textContent = T.formatTime(s.seconds);
  el.querySelector('#r-km').textContent = s.km.toFixed(2);
  el.querySelector('#r-pace').textContent = s.paceSec ? T.formatTime(s.paceSec) : '--';
  el.querySelector('#r-kcal').textContent = fmt(s.kcal);
  el.querySelector('#r-steps').textContent = fmt(s.steps);
  el.querySelector('#r-kmh').textContent = s.kmh.toFixed(1);
  const acc = T.getAccuracy();
  el.querySelector('#r-acc').textContent = acc == null ? '--' : `${acc}m`;

  // ---- メッセージ ----
  const msg = el.querySelector('#r-msg');
  const text = T.getError() || (active && run.paused ? '⏸ 一時停止中' : '')
    || (active && !run.points.length ? '📡 GPSを探しています…' : '');
  msg.hidden = !text;
  msg.textContent = text;

  // ---- ボタン ----
  el.querySelector('#r-btns').innerHTML = !active
    ? '<button class="btn primary big full" data-act="start">▶ スタート</button>'
    : run.paused
      ? `<button class="btn primary big" data-act="resume">▶ 再開</button>
         <button class="btn dark big" data-act="finish">■ 終了</button>
         <button class="btn danger" data-act="discard">捨てる</button>`
      : `<button class="btn sub big" data-act="pause">⏸ 一時停止</button>
         <button class="btn dark big" data-act="finish">■ 終了</button>`;

  // ---- 地図（点が増えた時だけ描き直す） ----
  const pts = run?.points || [];
  if (map && pts.length !== drawnLen) {
    routeLayer?.remove();
    routeLayer = drawRoute(map, pts, {
      live: true,
      splits: T.computeSplits(pts, curMode, profile.height),
      splitText,
      describe: (i) => pointText(pts, i, curMode, profile.height),
    });
    const last = pts[pts.length - 1];
    if (last) map.panTo([last[0], last[1]]); // 今いる場所についていく
    drawnLen = pts.length;
  }
}

/** 終了 → 運動として保存 → 地図の結果を表示 */
function finishRun() {
  const run = T.getRun();
  if (run && run.distance < 50 && !confirm('距離がほとんどありません。それでも保存しますか？')) return;
  const r = T.finish();
  if (!r) return;

  const { profile } = getData();
  const date = todayStr();
  const s = T.calcStats({ seconds: r.seconds, distance: r.distance, mode: r.mode }, { ...profile, weight: getWeightOn(date) });
  const entry = {
    id: uid(),
    name: r.mode === 'run' ? '🏃 ランニング（GPS）' : '🚶 ウォーキング（GPS）',
    detail: `${s.km.toFixed(2)}km・${T.formatTime(r.seconds)}・約${fmt(s.steps)}歩`,
    minutes: Math.round(r.seconds / 60),
    seconds: r.seconds,
    kcal: s.kcal,
    mode: r.mode,
    distance: Math.round(s.km * 100) / 100, // km
    steps: s.steps,
    route: r.points,
    phone: true, // iPhoneの消費カロリーにも入っている運動（二重計算しないため）
  };
  updateDay(date, (d) => d.exercises.push(entry));
  toast(`${s.km.toFixed(2)}km・${fmt(s.kcal)}kcal を記録しました`);
  state.date = date;
  go('home');
  openRunDetail(entry);
}
