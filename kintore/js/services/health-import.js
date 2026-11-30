// =============================================================
// services/health-import.js
// iPhone（ヘルスケア）の数字を取り込む
//
// iPhoneの「ショートカット」がつくる文字を読む：
//   例）kintore steps=8234 dist=6.2 active=430 weight=70.2
//   ※ 区切りは スペース / & / 改行 どれでもOK、「8,234」「430 kcal」も読める
//
// 取り込み方は2つ
//  ① クリップボード（ホーム画面のアプリはこちら）
//     ショートカットがコピー → アプリの「📱 iPhoneから取り込む」を押す
//  ② URL（Safariで開いている時）  ?steps=8234&dist=6.2
// =============================================================
import { updateDay } from '../storage.js';
import { todayStr, fmt } from '../utils.js';

const KEYS = ['steps', 'dist', 'active', 'weight', 'date'];

/** 文字から値を取り出す  → { steps, dist, active, weight, date } （無いものは入らない） */
export function parseHealthText(text) {
  const out = {};
  const s = String(text || '').normalize('NFKC');
  KEYS.forEach((k) => {
    // 「steps=8,234」「steps: 8234」の形を探す
    const m = s.match(new RegExp(`${k}\\s*[=:]\\s*([\\d.,-]+)`, 'i'));
    if (m) out[k] = k === 'date' ? m[1] : m[1].replace(/,/g, '');
  });
  return out;
}

/** URLSearchParams → 同じ形 */
export function fromParams(params) {
  const out = {};
  KEYS.forEach((k) => { if (params.has(k)) out[k] = String(params.get(k)).replace(/,/g, ''); });
  return out;
}

/** 値があるか */
export function hasHealth(v) {
  return ['steps', 'dist', 'active', 'weight'].some((k) => v[k] != null && v[k] !== '');
}

/**
 * 値を記録する
 * @returns {{date:string, msgs:string[]}} 記録した日付と、記録した内容の文
 */
export function applyHealth(v) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(v.date || '') ? v.date : todayStr();
  const msgs = [];

  const steps = Math.round(parseFloat(v.steps));
  if (steps >= 0 && steps < 200000) {
    updateDay(date, (d) => { d.steps = steps; });
    msgs.push(`歩数 ${fmt(steps)}歩`);
  }

  let km = parseFloat(v.dist);
  if (km > 200) km /= 1000; // m で来た時は km に直す
  if (km >= 0 && km < 200) {
    km = Math.round(km * 100) / 100;
    updateDay(date, (d) => { d.distance = km; });
    msgs.push(`距離 ${km}km`);
  }

  const kcal = Math.round(parseFloat(v.active));
  if (kcal >= 0 && kcal < 10000) {
    updateDay(date, (d) => { d.active = kcal; });
    msgs.push(`消費 ${fmt(kcal)}kcal`);
  }

  const w = parseFloat(v.weight);
  if (w > 20 && w < 300) {
    updateDay(date, (d) => { d.weight = Math.round(w * 10) / 10; });
    msgs.push(`体重 ${Math.round(w * 10) / 10}kg`);
  }
  return { date, msgs };
}

/** クリップボードから取り込む（ボタンを押した時に呼ぶ） */
export async function importFromClipboard() {
  if (!navigator.clipboard?.readText) throw new Error('このブラウザはクリップボードを読めません');
  const text = await navigator.clipboard.readText();
  const v = parseHealthText(text);
  if (!hasHealth(v)) throw new Error('iPhoneのデータが見つかりません。先にショートカットを実行してください');
  return applyHealth(v);
}
