// =============================================================
// storage.js
// データの保存・読み込み担当
// ・全部 iPhone のブラウザの中（localStorage）に保存
// ・サーバーには送らない（AIで計算する時だけ、入力した文字/写真をGeminiに送る）
// =============================================================

// 保存場所の名前（形を変える時は v2 にする）
// ※ アプリ名は「筋トレ」に変えたが、データが消えないように中の名前はそのまま
const KEY = 'yaselog:v1';

/** 初めて開いた時の初期データ */
const DEFAULT_DATA = {
  profile: {
    setupDone: false, // 最初の設定が終わったか
    sex: 'male',      // 'male' | 'female'
    age: 30,
    height: 170,      // cm
    weight: 70,       // kg（スタート時の体重）
    goalWeight: 63,   // kg
    activity: 1.2,    // 生活の活動量（1.2=座り仕事 など）
  },
  settings: {
    limitMode: 'auto',  // 'auto'=自動計算 / 'manual'=自分で決める
    manualLimit: 1800,  // 自分で決めた1日の上限kcal
    weeklyLoss: 0.5,    // 自動の時：1週間に何kg減らすペースか
    geminiKey: '',      // Google AI Studio の無料APIキー
    geminiModel: '',    // 空なら自動で選ぶ
  },
  days: {},     // { 'YYYY-MM-DD': { meals:[], exercises:[], steps:0, weight:null } }
  myFoods: [],  // 自分で登録した食品
  recent: [],   // 最近食べたもの（すぐ追加できるように）
};

/** 1日分の空データ */
function emptyDay() {
  // steps=歩数 / distance=歩行+走行距離(km) / active=iPhoneのアクティブエネルギー(kcal)
  return { meals: [], exercises: [], steps: 0, distance: 0, active: 0, weight: null };
}

/** 保存されているデータを読む（足りない項目は初期値で補う） */
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    const saved = JSON.parse(raw);
    return {
      ...structuredClone(DEFAULT_DATA),
      ...saved,
      profile: { ...DEFAULT_DATA.profile, ...saved.profile },
      settings: { ...DEFAULT_DATA.settings, ...saved.settings },
    };
  } catch (e) {
    console.error('読み込み失敗', e);
    return structuredClone(DEFAULT_DATA);
  }
}

let data = load(); // アプリ全体で使うデータ本体

/** 今のデータを保存 */
export function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    alert('保存に失敗しました（iPhoneの空き容量を確認してください）');
  }
}

/** データ全体を取得（読み取り用） */
export function getData() {
  return data;
}

/** 指定日のデータ（無ければ空データ） */
export function getDay(date) {
  return data.days[date] || emptyDay();
}

/** 指定日のデータを書き換えて保存  例: updateDay(d, day => day.steps = 8000) */
export function updateDay(date, fn) {
  if (!data.days[date]) data.days[date] = emptyDay();
  fn(data.days[date]);
  save();
}

/** 体の情報を更新 */
export function updateProfile(patch) {
  Object.assign(data.profile, patch);
  save();
}

/** 設定を更新 */
export function updateSettings(patch) {
  Object.assign(data.settings, patch);
  save();
}

/** 「最近食べたもの」に追加（同じものは先頭に移動、最大20件） */
export function addRecent(item) {
  data.recent = [item, ...data.recent.filter((r) => r.key !== item.key)].slice(0, 20);
  save();
}

/** マイ食品を追加 */
export function addMyFood(food) {
  data.myFoods.push(food);
  save();
}

/** マイ食品を削除 */
export function removeMyFood(id) {
  data.myFoods = data.myFoods.filter((f) => f.id !== id);
  save();
}

/** バックアップ用：全データをJSON文字列で出す */
export function exportJSON() {
  return JSON.stringify(data, null, 2);
}

/** バックアップから戻す */
export function importJSON(text) {
  const d = JSON.parse(text);
  if (!d || !d.days || !d.profile) throw new Error('筋トレのバックアップではありません');
  localStorage.setItem(KEY, JSON.stringify(d));
  data = load();
}

/** 全部消す */
export function resetAll() {
  localStorage.removeItem(KEY);
  data = load();
}
