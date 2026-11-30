// =============================================================
// app.js
// アプリの入口：画面の登録・タブ操作・URLからの自動記録・オフライン対応
// =============================================================
import { registerView, go } from './router.js';
import { renderHome } from './views/home.js';
import { renderMeal } from './views/meal.js';
import { renderExercise } from './views/exercise.js';
import { renderGraph } from './views/graph.js';
import { renderSettings } from './views/settings.js';
import { renderRun } from './views/run.js';
import * as tracker from './services/gps-tracker.js';
import { fromParams, hasHealth, applyHealth } from './services/health-import.js';
import { state } from './state.js';
import { toast } from './ui.js';
import { todayStr } from './utils.js';

// ---- 画面を登録 ----
registerView('home', renderHome);
registerView('meal', renderMeal);
registerView('exercise', renderExercise);
registerView('graph', renderGraph);
registerView('settings', renderSettings);
registerView('run', renderRun);

// ---- 下のタブ ----
document.querySelector('.tabbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (b) go(b.dataset.tab);
});

/**
 * かけ坊の中（iframe）で開かれているか
 *  kakeibo/app-switch.js が ?embed=1&sab=34 を付けて開く
 *  sab = 画面下のセーフエリアの高さ（iframeの中では測れないので親から受け取る）
 */
function setupEmbed() {
  const p = new URLSearchParams(location.search);
  if (p.get('embed') !== '1') return;
  document.documentElement.classList.add('embed');
  document.documentElement.style.setProperty('--sab', `${Number(p.get('sab')) || 0}px`);
}

/**
 * URLからの自動記録（Safariで開いた時用）
 *  ?steps=8234&dist=6.2&active=430&weight=70.2&date=2026-11-30
 * ※ ホーム画面のアプリは Safari とデータが別なので、クリップボード取り込みを使う
 */
function handleUrlParams() {
  const p = new URLSearchParams(location.search);
  const v = fromParams(p);
  if (!hasHealth(v)) return;
  const { date, msgs } = applyHealth(v);
  // 再読み込みで二重に記録しないよう、数字はURLから消す（embedなどは残す）
  ['steps', 'dist', 'active', 'weight', 'date'].forEach((k) => p.delete(k));
  history.replaceState(null, '', location.pathname + (p.toString() ? `?${p}` : ''));
  state.date = date;
  if (msgs.length) setTimeout(() => toast(`${msgs.join('・')} を自動で記録しました`), 300);
}

// ---- 日付が変わったら今日に合わせる（アプリを開きっぱなしの時） ----
let lastToday = todayStr();
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  const t = todayStr();
  if (t !== lastToday) {
    if (state.date === lastToday) state.date = t;
    lastToday = t;
    if (state.tab === 'home') go('home');
  }
});

// ---- オフラインでも開けるように（Service Worker） ----
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* プレビュー環境などでは無視 */ });
}

// ---- 記録中は上に「● 記録中 12:34」を出す（他の画面にいても分かるように） ----
const badge = document.getElementById('run-badge');
badge.onclick = () => go('run');
tracker.onChange((run) => {
  badge.hidden = !run || state.tab === 'run';
  if (run) badge.textContent = `● ${run.paused ? '一時停止中' : '記録中'} ${tracker.formatTime(tracker.elapsedSec())}`;
});

// ---- 起動 ----
setupEmbed();
handleUrlParams();
// 記録中にアプリが落ちていたら、続きから再開
if (tracker.resumeIfSaved()) {
  go('run');
  toast('記録を続きから再開しました');
} else {
  go('home');
}
