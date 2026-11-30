// =============================================================
// utils.js
// どの画面からでも使う小さな便利関数をまとめたファイル
// =============================================================

/** 日付を "YYYY-MM-DD" の文字列にする（データのキーに使う） */
export function todayStr(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** "YYYY-MM-DD" に n 日足した日付を返す（マイナスで過去） */
export function addDays(str, n) {
  const [y, m, d] = str.split('-').map(Number);
  return todayStr(new Date(y, m - 1, d + n));
}

/** 画面表示用：「11月30日(月)」の形にする */
export function formatJP(str) {
  const [y, m, d] = str.split('-').map(Number);
  const w = '日月火水木金土'[new Date(y, m - 1, d).getDay()];
  return `${m}月${d}日(${w})`;
}

/** グラフの目盛り用：「11/30」 */
export function formatShort(str) {
  const [, m, d] = str.split('-').map(Number);
  return `${m}/${d}`;
}

/** 記録ごとのID（重ならない文字列） */
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

/** HTMLに文字を入れる時の安全対策（< > などを無害化） */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/** 数字を「1,234」の形に */
export function fmt(n) {
  return Math.round(n).toLocaleString('ja-JP');
}

/** 検索用：カタカナ→ひらがな、全角半角・大文字小文字をそろえる */
export function normalize(s) {
  return String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/\s+/g, '');
}

/** 食事のタイミング（朝・昼・夜・間食） */
export const MEAL_SLOTS = [
  { id: 'breakfast', label: '朝ごはん', ic: '🌅' },
  { id: 'lunch', label: '昼ごはん', ic: '☀️' },
  { id: 'dinner', label: '夜ごはん', ic: '🌙' },
  { id: 'snack', label: '間食', ic: '🍪' },
];

/** 今の時刻から食事タイミングを自動で選ぶ */
export function mealSlotNow() {
  const h = new Date().getHours();
  if (h >= 4 && h < 10) return 'breakfast';
  if (h >= 10 && h < 15) return 'lunch';
  if (h >= 17 && h < 23) return 'dinner';
  return 'snack'; // 15〜17時・深夜は間食あつかい
}
