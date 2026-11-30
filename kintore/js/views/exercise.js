// =============================================================
// views/exercise.js
// 運動を記録する画面
//  ・ウォーキング：時間＋速さ
//  ・ランニング：距離と時間（速さからMETsを出す）
//  ・その他：時間だけ
// =============================================================
import { updateDay } from '../storage.js';
import { WALK_SPEEDS, OTHER_EXERCISES } from '../data/exercises.js';
import {
  exerciseKcal, walkingMets, runningMets, runKcalByDistance, getWeightOn,
} from '../calc.js';
import { openSheet, closeSheet, toast } from '../ui.js';
import { state } from '../state.js';
import { go } from '../router.js';
import { esc, fmt, uid, formatJP } from '../utils.js';
import { importGpxFile } from '../services/gpx-import.js';
import { openRunDetail } from '../components/run-detail.js';

const MINUTE_PRESETS = [10, 20, 30, 45, 60, 90];

/** 運動を記録 */
function addExercise(entry) {
  updateDay(state.date, (d) => d.exercises.push({ id: uid(), ...entry }));
  toast(`${entry.name} -${fmt(entry.kcal)}kcal を記録しました`);
}

export function renderExercise(el) {
  el.innerHTML = `
    <div class="sub-date">${formatJP(state.date)} に記録</div>
    <button class="card gps-btn" data-ex="gps">
      <span class="gps-ic">📍</span>
      <span><b>GPSで記録する</b><small>走った道が地図に赤く光ります</small></span>
      <span class="gps-go">›</span>
    </button>
    <!-- 他のアプリで記録したルート（GPX）を読み込む：画面OFFでも記録したい時用 -->
    <button class="card gps-btn gpx-btn" data-ex="gpx">
      <span class="gps-ic">📂</span>
      <span><b>GPXを読み込む</b><small>画面OFFで記録したルートを地図に出す</small></span>
      <span class="gps-go">›</span>
    </button>
    <input type="file" id="gpx-file" accept=".gpx,application/gpx+xml,application/xml,text/xml" hidden>
    <div class="muted small">あとから入力する時はこちら</div>
    <div class="ex-big">
      <button class="card ex-btn" data-ex="walk"><span>🚶</span>ウォーキング</button>
      <button class="card ex-btn" data-ex="run"><span>🏃</span>ランニング</button>
    </div>
    <div class="card list">
      ${OTHER_EXERCISES.map((x) => `
        <button class="food-row" data-ex="${x.id}">
          <span>${x.ic} ${esc(x.name)}<small>30分で 約${fmt(exerciseKcal(x.mets, getWeightOn(state.date), 30))}kcal</small></span><b>›</b>
        </button>`).join('')}
    </div>
    <p class="muted small center">※ 体重とMETs（国立健康・栄養研究所の表）から計算。安静時の分は引いてあります</p>
  `;

  el.onclick = (e) => {
    const b = e.target.closest('[data-ex]');
    if (!b) return;
    const id = b.dataset.ex;
    if (id === 'gps') go('run');
    else if (id === 'gpx') el.querySelector('#gpx-file').click(); // ファイル選択を開く
    else if (id === 'walk') openWalk();
    else if (id === 'run') openRun();
    else openOther(OTHER_EXERCISES.find((x) => x.id === id));
  };

  // GPXファイルを選んだ時 → 読み込んで保存 → 地図を表示
  el.querySelector('#gpx-file').onchange = async (e) => {
    const file = e.target.files[0];
    e.target.value = ''; // 同じファイルをもう一度選べるように空にする
    if (!file) return;
    try {
      const { date, entry } = await importGpxFile(file);
      toast(`${entry.distance.toFixed(2)}km・${fmt(entry.kcal)}kcal を記録しました`);
      state.date = date;
      go('home');
      openRunDetail(entry);
    } catch (err) {
      toast(err.message);
    }
  };
}

/** 時間のボタン＋入力欄 */
function minutesField(def = 30) {
  return `
    <div class="field"><label>時間（分）</label>
      <div class="chips wrap">${MINUTE_PRESETS.map((m) => `<button class="chip ${m === def ? 'active' : ''}" data-min="${m}">${m}分</button>`).join('')}</div>
      <input id="ex-min" type="number" inputmode="numeric" class="input" value="${def}">
    </div>`;
}

/** 時間ボタンを押した時に入力欄へ反映 */
function bindMinutes(sheet, update) {
  sheet.addEventListener('click', (e) => {
    const c = e.target.closest('[data-min]');
    if (!c) return;
    sheet.querySelector('#ex-min').value = c.dataset.min;
    sheet.querySelectorAll('[data-min]').forEach((x) => x.classList.toggle('active', x === c));
    update();
  });
  sheet.addEventListener('input', update);
}

/** ウォーキング */
function openWalk() {
  const w = getWeightOn(state.date);
  let speed = 4.0;
  const sheet = openSheet(`
    <h3 class="sheet-title">🚶 ウォーキング</h3>
    ${minutesField(30)}
    <div class="field"><label>速さ</label>
      <div class="chips wrap">${WALK_SPEEDS.map((s) => `<button class="chip ${s.v === speed ? 'active' : ''}" data-speed="${s.v}">${s.label}</button>`).join('')}</div>
    </div>
    <div class="sheet-total">-<span id="ex-total">0</span><small> kcal</small></div>
    <p class="muted small center">※ 1日の歩数を記録する場合、同じ歩きを二重に入れないでください</p>
    <button class="btn primary full" id="ex-add">記録する</button>`);

  const calc = () => {
    const min = Number(sheet.querySelector('#ex-min').value) || 0;
    return { min, kcal: Math.round(exerciseKcal(walkingMets(speed), w, min)) };
  };
  const update = () => { sheet.querySelector('#ex-total').textContent = calc().kcal; };
  sheet.addEventListener('click', (e) => {
    const c = e.target.closest('[data-speed]');
    if (!c) return;
    speed = Number(c.dataset.speed);
    sheet.querySelectorAll('[data-speed]').forEach((x) => x.classList.toggle('active', x === c));
    update();
  });
  bindMinutes(sheet, update);
  sheet.querySelector('#ex-add').onclick = () => {
    const { min, kcal } = calc();
    if (!min) { toast('時間を入れてください'); return; }
    const label = WALK_SPEEDS.find((s) => s.v === speed)?.label;
    addExercise({ name: 'ウォーキング', detail: `${min}分・${label}`, minutes: min, kcal });
    closeSheet();
  };
  update();
}

/** ランニング：距離と時間 → 速さ → METs */
function openRun() {
  const w = getWeightOn(state.date);
  const sheet = openSheet(`
    <h3 class="sheet-title">🏃 ランニング</h3>
    <div class="field"><label>距離（km）</label>
      <input id="run-km" type="number" step="0.1" inputmode="decimal" class="input" placeholder="例）5"></div>
    <div class="field"><label>時間（分）</label>
      <input id="run-min" type="number" inputmode="numeric" class="input" placeholder="例）30"></div>
    <div class="muted center" id="run-pace">距離と時間を入れるとペースも計算します</div>
    <div class="sheet-total">-<span id="ex-total">0</span><small> kcal</small></div>
    <button class="btn primary full" id="ex-add">記録する</button>`);

  const calc = () => {
    const km = Number(sheet.querySelector('#run-km').value) || 0;
    const min = Number(sheet.querySelector('#run-min').value) || 0;
    if (km && min) {
      // 両方ある → 速さからMETs（いちばん正確）
      const kmh = km / (min / 60);
      const pace = min / km;
      return {
        km, min,
        kcal: Math.round(exerciseKcal(runningMets(kmh), w, min)),
        info: `ペース ${Math.floor(pace)}分${String(Math.round((pace % 1) * 60)).padStart(2, '0')}秒/km（時速${kmh.toFixed(1)}km）`,
      };
    }
    if (km) return { km, min, kcal: Math.round(runKcalByDistance(w, km)), info: '距離から計算' };
    if (min) return { km, min, kcal: Math.round(exerciseKcal(runningMets(8), w, min)), info: '時速8kmとして計算' };
    return { km, min, kcal: 0, info: '距離と時間を入れるとペースも計算します' };
  };
  const update = () => {
    const r = calc();
    sheet.querySelector('#ex-total').textContent = r.kcal;
    sheet.querySelector('#run-pace').textContent = r.info;
  };
  sheet.addEventListener('input', update);
  sheet.querySelector('#ex-add').onclick = () => {
    const r = calc();
    if (!r.kcal) { toast('距離か時間を入れてください'); return; }
    const detail = [r.km && `${r.km}km`, r.min && `${r.min}分`].filter(Boolean).join('・');
    addExercise({ name: 'ランニング', detail, minutes: r.min, kcal: r.kcal });
    closeSheet();
  };
  update();
}

/** その他の運動 */
function openOther(x) {
  const w = getWeightOn(state.date);
  const sheet = openSheet(`
    <h3 class="sheet-title">${x.ic} ${esc(x.name)}</h3>
    ${minutesField(30)}
    <div class="sheet-total">-<span id="ex-total">0</span><small> kcal</small></div>
    <button class="btn primary full" id="ex-add">記録する</button>`);
  const calc = () => {
    const min = Number(sheet.querySelector('#ex-min').value) || 0;
    return { min, kcal: Math.round(exerciseKcal(x.mets, w, min)) };
  };
  const update = () => { sheet.querySelector('#ex-total').textContent = calc().kcal; };
  bindMinutes(sheet, update);
  sheet.querySelector('#ex-add').onclick = () => {
    const { min, kcal } = calc();
    if (!min) { toast('時間を入れてください'); return; }
    addExercise({ name: x.name, detail: `${min}分`, minutes: min, kcal });
    closeSheet();
  };
  update();
}
