// =============================================================
// app-switch.js
// 一番上の「家計簿 ⇄ 筋トレ」切り替え
//
// ・筋トレアプリは kintore/ フォルダにあり、iframe で開く
//   （同じアドレスなので、保存データやGeminiキーも同じiPhone内）
// ・一度開いた筋トレは閉じずに隠すだけ → GPS記録中に家計簿を見ても記録は止まらない
// ・最後に開いていた方を覚えておき、次に起動した時もそちらを表示
// =============================================================
(function () {
  const KEY = 'app_mode';           // 'kakeibo' | 'fit'
  const FIT_URL = 'kintore/index.html';
  const HEALTH_KEYS = ['steps', 'dist', 'active', 'weight', 'date']; // 筋トレに渡すURLの値

  const bar = document.getElementById('appswitch');
  let frame = null;

  /** 画面下のセーフエリアの高さ(px)を測る（iframeの中では測れないので親で測って渡す） */
  function safeBottom() {
    const probe = document.createElement('div');
    probe.className = 'asw-probe';
    document.body.appendChild(probe);
    const h = Math.round(probe.getBoundingClientRect().height);
    probe.remove();
    return h;
  }

  /** 筋トレの iframe を作る（最初に開いた時だけ） */
  function ensureFrame() {
    if (frame) return frame;
    const q = new URLSearchParams({ embed: '1', sab: String(safeBottom()) });
    // ショートカット等で URL に歩数などが付いていたら、筋トレにそのまま渡す
    const here = new URLSearchParams(location.search);
    HEALTH_KEYS.forEach((k) => { if (here.has(k)) q.set(k, here.get(k)); });

    frame = document.createElement('iframe');
    frame.className = 'fitframe';
    frame.title = '筋トレ';
    frame.src = `${FIT_URL}?${q}`;
    // 位置情報(GPS)・画面ON・クリップボードを iframe の中でも使えるようにする
    frame.allow = 'geolocation; screen-wake-lock; clipboard-read; clipboard-write';
    document.body.appendChild(frame);
    return frame;
  }

  /** 切り替える */
  function setMode(mode) {
    const fit = mode === 'fit';
    bar.classList.toggle('fit', fit);
    document.body.classList.toggle('mode-fit', fit);
    bar.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('on', b.dataset.mode === mode));
    if (fit) ensureFrame().hidden = false;
    else if (frame) frame.hidden = true;
    // ステータスバーの色も合わせる
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', fit ? '#16a34a' : '#A487B4');
    try { localStorage.setItem(KEY, mode); } catch (e) { /* 保存できなくても動く */ }
  }

  // ---- ボタン ----
  bar.innerHTML = `
    <div class="asw" role="tablist">
      <button data-mode="kakeibo" role="tab">💰 家計簿</button>
      <button data-mode="fit" role="tab">💪 筋トレ</button>
    </div>`;
  bar.addEventListener('click', (e) => {
    const b = e.target.closest('[data-mode]');
    if (b) setMode(b.dataset.mode);
  });

  // ---- 起動時 ----
  const hasHealth = HEALTH_KEYS.some((k) => new URLSearchParams(location.search).has(k));
  let last = 'kakeibo';
  try { last = localStorage.getItem(KEY) || 'kakeibo'; } catch (e) { /* なし */ }
  // 筋トレ用の値が付いて開かれた時・GPS記録中だった時は筋トレを表示
  let running = false;
  try { running = !!localStorage.getItem('yaselog:run-active'); } catch (e) { /* なし */ }
  setMode(hasHealth || running ? 'fit' : last);
})();
