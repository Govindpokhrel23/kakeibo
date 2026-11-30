// =============================================================
// views/home.js
// ホーム画面：今日の判定（痩せてる？）・残りkcal・体重/歩数・記録一覧
// =============================================================
import { getData, getDay, updateDay } from '../storage.js';
import { summarizeDay, verdict, getWeightOn } from '../calc.js';
import { state } from '../state.js';
import { go, rerender } from '../router.js';
import { toast } from '../ui.js';
import { openRunDetail } from '../components/run-detail.js';
import { importFromClipboard } from '../services/health-import.js';
import {
  esc, fmt, formatJP, todayStr, addDays, MEAL_SLOTS,
} from '../utils.js';

export function renderHome(el) {
  const data = getData();

  // ---- 初めての時は設定へ案内 ----
  if (!data.profile.setupDone) {
    el.innerHTML = `
      <section class="card welcome">
        <div class="big-emoji">⚖️</div>
        <h2>筋トレへようこそ</h2>
        <p>最初に体の情報を入れると、1日に食べていい量を自動で計算します。</p>
        <button class="btn primary full" data-act="setup">体の情報を入れる</button>
      </section>`;
    el.onclick = (e) => { if (e.target.closest('[data-act="setup"]')) go('settings'); };
    return;
  }

  const isToday = state.date === todayStr();
  const s = summarizeDay(state.date);
  const v = verdict(s, isToday);
  const day = getDay(state.date);
  const pct = Math.min(100, (s.intake / s.limit) * 100);

  el.innerHTML = `
    <!-- 日付の切り替え -->
    <div class="date-nav">
      <button data-act="prev">‹</button>
      <div class="date-label">${isToday ? '今日 ' : ''}${formatJP(state.date)}</div>
      <button data-act="next" ${isToday ? 'disabled' : ''}>›</button>
    </div>
    ${isToday ? '' : '<button class="btn ghost small center" data-act="today">今日にもどる</button>'}

    <!-- 判定 -->
    <section class="card verdict lv-${v.level}">
      <div class="v-emoji">${v.emoji}</div>
      <div>
        <div class="v-title">${v.title}</div>
        <div class="v-sub">${v.sub}</div>
      </div>
    </section>
    ${v.warn ? `<div class="notice warn">⚠️ ${esc(v.warn)}</div>` : ''}

    <!-- 上限まであと何kcal -->
    <section class="card">
      <div class="row-between"><span class="label">食べた量</span>
        <span><b class="num">${fmt(s.intake)}</b> / ${fmt(s.limit)} kcal</span></div>
      <div class="bar"><div class="bar-fill ${s.intake > s.limit ? 'over' : ''}" style="width:${pct}%"></div></div>
      <div class="remain">${s.remain >= 0
        ? `あと <b>${fmt(s.remain)}</b> kcal 食べられます`
        : `<b class="red">${fmt(-s.remain)} kcal オーバー</b>`}</div>
    </section>

    <!-- 摂取・消費・収支 -->
    <section class="card stats3">
      <div><div class="label">摂取</div><div class="num">${fmt(s.intake)}</div></div>
      <div><div class="label">消費</div><div class="num">${fmt(s.burn)}</div></div>
      <div><div class="label">収支</div><div class="num ${s.balance < 0 ? 'green' : 'red'}">${s.balance > 0 ? '+' : ''}${fmt(s.balance)}</div></div>
    </section>
    <details class="card">
      <summary>消費の内訳 ${s.source === 'apple' ? '<span class="tag apple">iPhoneのデータ</span>' : ''}</summary>
      ${s.source === 'apple' ? `
        <div class="kv"><span>基礎代謝＋食事で使う分</span><span>${fmt(s.base)} kcal</span></div>
        <div class="kv"><span>iPhoneのアクティブエネルギー</span><span>${fmt(s.stepsKcal)} kcal</span></div>
        <div class="kv"><span>運動（iPhoneが数えていない分）</span><span>${fmt(s.exercise)} kcal</span></div>` : `
        <div class="kv"><span>基礎代謝×生活の活動量</span><span>${fmt(s.base)} kcal</span></div>
        <div class="kv"><span>運動</span><span>${fmt(s.exercise)} kcal</span></div>
        <div class="kv"><span>歩いた分（3000歩をこえた分）</span><span>${fmt(s.stepsKcal)} kcal</span></div>
        <p class="muted small">ショートカットでiPhoneの消費カロリーを送ると、もっと正確になります</p>`}
    </details>

    <!-- 体重・歩数 -->
    <section class="card">
      <div class="input-row">
        <label>⚖️ 体重</label>
        <input id="in-weight" type="number" step="0.1" inputmode="decimal" class="input"
          value="${day.weight ?? ''}" placeholder="${getWeightOn(state.date)}">
        <span>kg</span>
        <button class="btn sub small" data-act="save-weight">記録</button>
      </div>
      <div class="input-row">
        <label>👣 歩数</label>
        <input id="in-steps" type="number" inputmode="numeric" class="input"
          value="${day.steps || ''}" placeholder="0">
        <span>歩</span>
        <button class="btn sub small" data-act="save-steps">記録</button>
      </div>
      ${s.distance || s.active ? `<div class="muted small">📱 iPhoneから：${s.distance ? `距離 ${s.distance}km` : ''} ${s.active ? `・消費 ${fmt(s.active)}kcal` : ''}</div>` : ''}
      <button class="btn sub full import-btn" data-act="import-health">📱 iPhoneのデータを取り込む</button>
    </section>

    <!-- 食事一覧 -->
    <section class="card">
      <div class="row-between"><h3>🍽️ 食事</h3><button class="btn primary small" data-act="add-meal">＋ 追加</button></div>
      ${mealList(day)}
    </section>

    <!-- 運動一覧 -->
    <section class="card">
      <div class="row-between"><h3>🏃 運動</h3><button class="btn primary small" data-act="add-ex">＋ 追加</button></div>
      ${day.exercises.length
        ? day.exercises.map((x) => `
          <div class="item">
            <div><div>${esc(x.name)}</div><small>${esc(x.detail || '')}</small>
              ${x.route?.length ? `<button class="map-btn" data-act="show-route" data-id="${x.id}">🗺️ 地図を見る</button>` : ''}</div>
            <div class="item-r"><b>-${fmt(x.kcal)}</b><button class="del" data-act="del-ex" data-id="${x.id}">✕</button></div>
          </div>`).join('')
        : '<div class="empty">まだありません</div>'}
    </section>
  `;

  // ---- ボタン操作 ----
  el.onclick = (e) => {
    const t = e.target.closest('[data-act]');
    if (!t) return;
    const act = t.dataset.act;
    if (act === 'prev') { state.date = addDays(state.date, -1); rerender(); }
    if (act === 'next') { state.date = addDays(state.date, 1); rerender(); }
    if (act === 'today') { state.date = todayStr(); rerender(); }
    if (act === 'add-meal') go('meal');
    if (act === 'add-ex') go('exercise');

    if (act === 'save-weight') {
      const w = parseFloat(el.querySelector('#in-weight').value);
      if (!(w > 20 && w < 300)) { toast('体重を正しく入れてください'); return; }
      updateDay(state.date, (d) => { d.weight = Math.round(w * 10) / 10; });
      toast(`体重 ${w}kg を記録しました`);
      rerender();
    }
    if (act === 'save-steps') {
      const n = parseInt(el.querySelector('#in-steps').value, 10) || 0;
      updateDay(state.date, (d) => { d.steps = Math.max(0, n); });
      toast(`歩数 ${fmt(n)}歩 を記録しました`);
      rerender();
    }
    if (act === 'del-meal' && confirm('この食事を消しますか？')) {
      updateDay(state.date, (d) => { d.meals = d.meals.filter((m) => m.id !== t.dataset.id); });
      rerender();
    }
    if (act === 'import-health') {
      // ショートカットがコピーした歩数・距離・消費をクリップボードから読む
      importFromClipboard()
        .then(({ date, msgs }) => {
          state.date = date;
          toast(`${msgs.join('・')} を取り込みました`);
          rerender();
        })
        .catch((err) => toast(err.message));
    }
    if (act === 'show-route') {
      const ex = day.exercises.find((x) => x.id === t.dataset.id);
      if (ex) openRunDetail(ex);
    }
    if (act === 'del-ex' && confirm('この運動を消しますか？')) {
      updateDay(state.date, (d) => { d.exercises = d.exercises.filter((x) => x.id !== t.dataset.id); });
      rerender();
    }
  };
}

/** 食事を「朝・昼・夜・間食」ごとに並べる */
function mealList(day) {
  if (!day.meals.length) return '<div class="empty">まだありません</div>';
  return MEAL_SLOTS.map((slot) => {
    const list = day.meals.filter((m) => m.slot === slot.id);
    if (!list.length) return '';
    const total = list.reduce((a, m) => a + m.kcal, 0);
    return `
      <div class="slot-head">${slot.ic} ${slot.label}<span>${fmt(total)} kcal</span></div>
      ${list.map((m) => `
        <div class="item">
          <div><div>${esc(m.name)}${m.source === 'ai' ? ' <span class="tag">AI</span>' : ''}</div><small>${esc(m.detail || '')}</small></div>
          <div class="item-r"><b>${fmt(m.kcal)}</b><button class="del" data-act="del-meal" data-id="${m.id}">✕</button></div>
        </div>`).join('')}`;
  }).join('');
}
