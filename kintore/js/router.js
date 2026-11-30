// =============================================================
// router.js
// タブ切り替え担当（どの画面を表示するか）
// =============================================================
import { state } from './state.js';

const views = {}; // { home: 描画関数, meal: ..., }

/** 画面を登録（app.js から呼ぶ） */
export function registerView(name, renderFn) {
  views[name] = renderFn;
}

/** 画面を切り替える */
export function go(name) {
  state.tab = name;
  // 下のタブの色を切り替え
  document.querySelectorAll('.tabbar button').forEach((b) => {
    // GPS記録画面(run)は「運動」タブの中の画面なので、運動タブを光らせる
    const tab = name === 'run' ? 'exercise' : name;
    b.classList.toggle('active', b.dataset.tab === tab);
  });
  const el = document.getElementById('view');
  // 前の画面のイベントを消してから描く
  el.onclick = null;
  el.oninput = null;
  el.onchange = null;
  views[name](el);
  window.scrollTo(0, 0);
}

/** 今の画面を描き直す（スクロール位置はそのまま） */
export function rerender() {
  const y = window.scrollY;
  go(state.tab);
  window.scrollTo(0, y);
}
