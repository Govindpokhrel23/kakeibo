// =============================================================
// views/meal.js
// 食事を記録する画面
//  ① AIで自動計算（文字 or 写真）
//  ② 食品リストから選ぶ（ごはんの量・麺の量・スープを聞く）
//  ③ 自分で入力（マイ食品に保存もできる）
// =============================================================
import {
  getData, updateDay, addRecent, addMyFood, removeMyFood,
} from '../storage.js';
import { FOODS, CATEGORIES } from '../data/foods.js';
import { calcFoodKcal, defaultFoodOpts, summarizeDay } from '../calc.js';
import { openFoodSheet } from '../components/food-sheet.js';
import { estimateMeal, getKey } from '../services/gemini.js';
import { openSheet, closeSheet, toast } from '../ui.js';
import { state } from '../state.js';
import {
  esc, fmt, uid, normalize, formatJP, mealSlotNow, MEAL_SLOTS,
} from '../utils.js';

// この画面だけの状態
const ui = { cat: 'recent', q: '', slot: null, photo: null };

/** 食品をIDで探す（マイ食品も含む） */
function findFood(id) {
  return FOODS.find((f) => f.id === id) || getData().myFoods.find((f) => f.id === id);
}

/** 食事を記録する（全部の追加はここを通る） */
function addMeal(entry) {
  updateDay(state.date, (d) => {
    d.meals.push({ id: uid(), slot: ui.slot, source: 'db', ...entry });
  });
  // 最近食べたものに入れる（同じ料理・同じ量は1つにまとめる）
  addRecent({ key: `${entry.foodId || entry.name}|${entry.detail}|${entry.kcal}`, ...entry });
  const s = summarizeDay(state.date);
  toast(`${entry.name} ${fmt(entry.kcal)}kcal を追加（合計 ${fmt(s.intake)} / ${fmt(s.limit)}）`);
}

export function renderMeal(el) {
  if (!ui.slot) ui.slot = mealSlotNow();

  el.innerHTML = `
    <div class="sub-date">${formatJP(state.date)} に記録</div>
    <div class="seg">
      ${MEAL_SLOTS.map((s) => `<button class="${s.id === ui.slot ? 'active' : ''}" data-slot="${s.id}">${s.ic}<br>${s.label}</button>`).join('')}
    </div>

    <!-- ① AI -->
    <section class="card ai-card">
      <div class="card-title">🤖 AIで自動計算</div>
      <textarea id="ai-text" class="input" rows="2" placeholder="例）吉野家の牛丼 大盛り、みそ汁&#10;例）ラーメン屋で味噌ラーメン、スープ半分"></textarea>
      <div class="row gap">
        <label class="btn sub">📷 写真で計算<input type="file" accept="image/*" id="ai-photo" hidden></label>
        <button class="btn primary grow" data-act="ai">AIで計算</button>
      </div>
      <div id="ai-status"></div>
    </section>

    <!-- ② リストから選ぶ -->
    <input id="q" class="input search" placeholder="🔍 料理名で検索（例：うどん、からあげ）" value="${esc(ui.q)}">
    <div class="chips scroll" id="cats">
      <button class="chip" data-cat="recent">🕘 最近</button>
      <button class="chip" data-cat="my">⭐ マイ食品</button>
      ${CATEGORIES.map((c) => `<button class="chip" data-cat="${c.id}">${c.label}</button>`).join('')}
    </div>
    <div id="food-list" class="card list"></div>

    <!-- ③ 自分で入力 -->
    <button class="btn ghost full" data-act="manual">✏️ 見つからない時は自分で入力</button>
  `;

  renderList(el);

  // ---- 検索（文字を打つたびにリストだけ更新） ----
  el.oninput = (e) => {
    if (e.target.id === 'q') { ui.q = e.target.value; renderList(el); }
  };

  // ---- 写真を選んだらすぐAIで計算（自動化） ----
  el.onchange = (e) => {
    if (e.target.id === 'ai-photo' && e.target.files[0]) {
      ui.photo = e.target.files[0];
      runAI(el);
    }
  };

  // ---- ボタン操作 ----
  el.onclick = (e) => {
    const slotBtn = e.target.closest('[data-slot]');
    if (slotBtn) {
      ui.slot = slotBtn.dataset.slot;
      el.querySelectorAll('[data-slot]').forEach((b) => b.classList.toggle('active', b === slotBtn));
      return;
    }
    const catBtn = e.target.closest('[data-cat]');
    if (catBtn) { ui.cat = catBtn.dataset.cat; ui.q = ''; el.querySelector('#q').value = ''; renderList(el); return; }

    const foodBtn = e.target.closest('[data-food]');
    if (foodBtn) { const f = findFood(foodBtn.dataset.food); if (f) openFoodSheet(f, null, addMeal); return; }

    const recentBtn = e.target.closest('[data-recent]');
    if (recentBtn) { openRecent(getData().recent[Number(recentBtn.dataset.recent)]); return; }

    const delMy = e.target.closest('[data-delmy]');
    if (delMy) {
      if (confirm('マイ食品から消しますか？')) { removeMyFood(delMy.dataset.delmy); renderList(el); }
      return;
    }

    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'ai') runAI(el);
    if (act === 'manual') openManualSheet();
  };
}

/** 食品リストを描く */
function renderList(el) {
  const box = el.querySelector('#food-list');
  const { recent, myFoods } = getData();
  // カテゴリボタンの色
  el.querySelectorAll('#cats .chip').forEach((c) => c.classList.toggle('active', !ui.q && c.dataset.cat === ui.cat));

  // 検索中は全部から探す
  if (ui.q) {
    const q = normalize(ui.q);
    const hit = [...myFoods, ...FOODS].filter((f) => normalize(`${f.name}${f.kw || ''}`).includes(q));
    box.innerHTML = hit.length ? hit.map(foodRow).join('') : '<div class="empty">見つかりません。AIか自分で入力を使ってください</div>';
    return;
  }
  if (ui.cat === 'recent') {
    box.innerHTML = recent.length
      ? recent.map((r, i) => `
        <button class="food-row" data-recent="${i}">
          <span>${esc(r.name)}<small>${esc(r.detail || '')}</small></span><b>${fmt(r.kcal)}</b>
        </button>`).join('')
      : '<div class="empty">食べたものがここに出ます（次からワンタップ）</div>';
    return;
  }
  if (ui.cat === 'my') {
    box.innerHTML = myFoods.length
      ? myFoods.map((f) => `<div class="row-del">${foodRow(f)}<button class="del" data-delmy="${f.id}">✕</button></div>`).join('')
      : '<div class="empty">「自分で入力」で保存した食品がここに出ます</div>';
    return;
  }
  box.innerHTML = FOODS.filter((f) => f.cat === ui.cat).map(foodRow).join('');
}

/** 食品1行 */
function foodRow(f) {
  const kcal = Math.round(calcFoodKcal(f, defaultFoodOpts(f)));
  const unit = f.per100 ? `${f.defaultG}g` : (f.unit || '1人前');
  const ask = [f.rice && '🍚', f.noodle && '🍜', f.soup && '🥣'].filter(Boolean).join('');
  return `
    <button class="food-row" data-food="${f.id}">
      <span>${esc(f.name)}<small>${esc(unit)} ${ask}</small></span><b>約${fmt(kcal)}</b>
    </button>`;
}

/** 最近食べたものをタップした時 */
function openRecent(r) {
  if (!r) return;
  const f = r.foodId && findFood(r.foodId);
  if (f && r.opts) { openFoodSheet(f, r.opts, addMeal); return; }
  // AI・手入力のものはそのまま追加するか確認
  const sheet = openSheet(`
    <h3 class="sheet-title">${esc(r.name)}</h3>
    <div class="sheet-total">${fmt(r.kcal)}<small> kcal</small></div>
    <button class="btn primary full" id="re-add">もう一度追加</button>`);
  sheet.querySelector('#re-add').onclick = () => {
    addMeal({ name: r.name, detail: r.detail, kcal: r.kcal, source: r.source });
    closeSheet();
  };
}

/** 自分で入力するシート */
function openManualSheet() {
  const sheet = openSheet(`
    <h3 class="sheet-title">自分で入力</h3>
    <div class="field"><label>料理名</label><input id="m-name" class="input" placeholder="例）お母さんのカレー"></div>
    <div class="field"><label>カロリー（kcal）</label><input id="m-kcal" type="number" inputmode="numeric" class="input" placeholder="例）650"></div>
    <label class="check"><input type="checkbox" id="m-save" checked> マイ食品に保存する（次から選べる）</label>
    <button class="btn primary full" id="m-add">追加する</button>`);
  sheet.querySelector('#m-add').onclick = () => {
    const name = sheet.querySelector('#m-name').value.trim();
    const kcal = Math.round(Number(sheet.querySelector('#m-kcal').value));
    if (!name || !(kcal >= 0)) { toast('料理名とカロリーを入れてください'); return; }
    if (sheet.querySelector('#m-save').checked) {
      addMyFood({ id: `my_${uid()}`, cat: 'my', name, unit: '1人前', kcal });
    }
    addMeal({ name, detail: '1人前', kcal, source: 'manual' });
    closeSheet();
  };
}

/** AIで計算する */
async function runAI(el) {
  const text = el.querySelector('#ai-text').value.trim();
  const status = el.querySelector('#ai-status');
  if (!text && !ui.photo) { toast('食べたものを書くか、写真を選んでください'); return; }
  if (!getKey()) { toast('設定タブでGeminiのAPIキーを入れてください'); return; }

  status.innerHTML = '<div class="loading">🤖 計算中…</div>';
  try {
    const res = await estimateMeal({ text, file: ui.photo });
    status.innerHTML = '';
    openAiResult(res, () => {
      // 追加したら入力を空にする
      el.querySelector('#ai-text').value = '';
      el.querySelector('#ai-photo').value = '';
      ui.photo = null;
    });
  } catch (err) {
    status.innerHTML = `<div class="notice warn">${esc(err.message)}</div>`;
  } finally {
    // 同じ写真をもう一度選べるようにリセット
    el.querySelector('#ai-photo').value = '';
    ui.photo = null;
  }
}

/** AIの結果を確認・修正して追加するシート */
function openAiResult(res, onDone) {
  const sheet = openSheet(`
    <h3 class="sheet-title">AIの計算結果</h3>
    ${res.comment ? `<p class="muted">${esc(res.comment)}</p>` : ''}
    ${res.items.map((it, i) => `
      <div class="ai-item">
        <label class="check"><input type="checkbox" data-i="${i}" checked>
          <span>${esc(it.name)}<small>${esc(it.amount)}</small></span></label>
        <input type="number" inputmode="numeric" class="input kcal-in" data-k="${i}" value="${it.kcal}"><span>kcal</span>
      </div>`).join('')}
    <div class="sheet-total"><span id="ai-total">0</span><small> kcal</small></div>
    <p class="muted small">数字は直せます。違う時はタップして修正してください</p>
    <button class="btn primary full" id="ai-add">追加する</button>`);

  const items = res.items.map((it) => ({ ...it, on: true }));
  const update = () => {
    sheet.querySelector('#ai-total').textContent = fmt(items.filter((i) => i.on).reduce((a, i) => a + i.kcal, 0));
  };
  sheet.addEventListener('input', (e) => {
    if (e.target.dataset.k != null) items[e.target.dataset.k].kcal = Math.round(Number(e.target.value) || 0);
    if (e.target.dataset.i != null) items[e.target.dataset.i].on = e.target.checked;
    update();
  });
  sheet.querySelector('#ai-add').onclick = () => {
    items.filter((i) => i.on).forEach((i) => addMeal({ name: i.name, detail: i.amount, kcal: i.kcal, source: 'ai' }));
    closeSheet();
    onDone();
  };
  update();
}
