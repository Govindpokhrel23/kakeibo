// =============================================================
// ui.js
// 下から出てくるシート（ポップアップ）と、トースト（短い通知）
// =============================================================

const root = () => document.getElementById('sheet-root');

/** 下からシートを出す。中身のHTMLを渡すと、シートの要素を返す */
export function openSheet(innerHtml) {
  const r = root();
  r.innerHTML = `
    <div class="sheet-bg"></div>
    <div class="sheet" role="dialog">
      <div class="sheet-handle"></div>
      <button class="sheet-close" aria-label="閉じる">✕</button>
      ${innerHtml}
    </div>`;
  r.classList.add('open');
  r.querySelector('.sheet-bg').onclick = closeSheet;
  r.querySelector('.sheet-close').onclick = closeSheet;
  return r.querySelector('.sheet');
}

/** シートを閉じる */
export function closeSheet() {
  const r = root();
  r.classList.remove('open');
  r.innerHTML = '';
}

let toastTimer = null;
/** 画面下に短いメッセージを出す */
export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}
