// =============================================================
// components/food-sheet.js
// 食品をタップした時に出るシート
// 「ごはん何グラム？」「麺は大盛り？」「スープは飲んだ？」を聞いてkcalを出す
// =============================================================
import {
  RICE_PRESETS, GRAM_PRESETS, NOODLE_PRESETS, SOUP_PRESETS,
} from '../data/foods.js';
import { calcFoodKcal, defaultFoodOpts } from '../calc.js';
import { openSheet, closeSheet } from '../ui.js';
import { esc } from '../utils.js';

/** 数を1つずつ数える食品か（唐揚げ・餃子など）→ ＋−を1ずつにする */
function stepOf(food) {
  return /個|本|貫|切れ|品|枚/.test(food.unit || '') && (food.kcal || 0) <= 120 ? 1 : 0.5;
}

/** ボタンの列（チップ）をつくる */
function chips(key, presets, current) {
  return `<div class="chips wrap">${presets
    .map((p) => `<button class="chip ${p.v === current ? 'active' : ''}" data-k="${key}" data-v="${p.v}">${p.label}</button>`)
    .join('')}</div>`;
}

/** 選んだ内容を短い文にする（記録一覧に出す） */
export function describeOpts(food, o) {
  if (food.per100) return `${o.grams}g`;
  const parts = [`${food.unit || '1人前'}×${o.qty}`];
  if (food.rice) parts.push(`ごはん${o.riceG}g`);
  if (food.noodle) parts.push(`麺${NOODLE_PRESETS.find((p) => p.v === o.noodleMult)?.label || ''}`);
  if (food.soup) parts.push(`${food.soupLabel || 'スープ'}${SOUP_PRESETS.find((p) => p.v === o.soupRatio)?.label || ''}`);
  return parts.join('・');
}

/**
 * シートを開く
 * @param food     食品データ
 * @param initOpts 前回の選び方（最近食べたものから開いた時）
 * @param onAdd    「追加する」を押した時に呼ぶ関数
 */
export function openFoodSheet(food, initOpts, onAdd) {
  const o = { ...defaultFoodOpts(food), ...(initOpts || {}) };
  const step = stepOf(food);

  // ---- 見た目 ----
  let body = '';
  if (food.per100) {
    // 重さで量る食品
    body += `
      <div class="field"><label>重さ（g）</label>
        ${chips('grams', food.presets === 'rice' ? RICE_PRESETS : GRAM_PRESETS, o.grams)}
        <input type="number" inputmode="numeric" class="input" data-k="grams" value="${o.grams}">
      </div>`;
  } else {
    // 個数・杯数
    body += `
      <div class="field"><label>量（${esc(food.unit || '1人前')}）</label>
        <div class="stepper">
          <button data-step="-${step}">−</button><span id="fs-qty">${o.qty}</span><button data-step="${step}">＋</button>
        </div>
      </div>`;
  }
  if (food.rice) {
    body += `
      <div class="field"><label>🍚 ごはんの量（g）</label>
        ${chips('riceG', RICE_PRESETS, o.riceG)}
        <input type="number" inputmode="numeric" class="input" data-k="riceG" value="${o.riceG}">
      </div>`;
  }
  if (food.noodle) {
    body += `<div class="field"><label>🍜 麺の量</label>${chips('noodleMult', NOODLE_PRESETS, o.noodleMult)}</div>`;
  }
  if (food.soup) {
    body += `<div class="field"><label>🥣 ${esc(food.soupLabel || 'スープ')}は？</label>${chips('soupRatio', SOUP_PRESETS, o.soupRatio)}</div>`;
  }

  const sheet = openSheet(`
    <h3 class="sheet-title">${esc(food.name)}</h3>
    ${body}
    <div class="sheet-total"><span id="fs-total">0</span><small> kcal</small></div>
    <button class="btn primary full" id="fs-add">追加する</button>
  `);

  // ---- 合計を更新 ----
  const update = () => {
    sheet.querySelector('#fs-total').textContent = Math.round(calcFoodKcal(food, o)).toLocaleString();
    sheet.querySelectorAll('.chip[data-k]').forEach((c) => {
      c.classList.toggle('active', Number(c.dataset.v) === o[c.dataset.k]);
    });
  };

  // ---- ボタン操作 ----
  sheet.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip[data-k]');
    if (chip) {
      o[chip.dataset.k] = Number(chip.dataset.v);
      // 同じ項目の数字入力欄もそろえる
      const inp = sheet.querySelector(`input[data-k="${chip.dataset.k}"]`);
      if (inp) inp.value = chip.dataset.v;
      update();
    }
    const st = e.target.closest('[data-step]');
    if (st) {
      o.qty = Math.max(step, Math.round((o.qty + Number(st.dataset.step)) * 10) / 10);
      sheet.querySelector('#fs-qty').textContent = o.qty;
      update();
    }
  });
  // 数字を直接入力した時
  sheet.addEventListener('input', (e) => {
    const k = e.target.dataset.k;
    if (k) { o[k] = Number(e.target.value) || 0; update(); }
  });

  // ---- 追加 ----
  sheet.querySelector('#fs-add').onclick = () => {
    onAdd({
      name: food.name,
      detail: describeOpts(food, o),
      kcal: Math.round(calcFoodKcal(food, o)),
      foodId: food.id,
      opts: { ...o },
    });
    closeSheet();
  };

  update();
}
