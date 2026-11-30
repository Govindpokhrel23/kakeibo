// =============================================================
// calc.js
// カロリー計算の中心（数字のロジックは全部ここ）
//
// 考え方：
//  1日の消費 = 基礎代謝 × 生活の活動量  … 何もしなくても使う分
//            + 運動の分（安静時の分は引いて二重計算しない）
//            + 歩数の分（ふだん歩く3000歩をこえた分だけ）
//  収支 = 食べた量 − 1日の消費
//  脂肪1kg ≒ 7200kcal で体重の変化に換算
// =============================================================
import { getData, getDay } from './storage.js';
import {
  RICE_PER100,
} from './data/foods.js';
import { WALK_TABLE, RUN_TABLE } from './data/exercises.js';

export const KCAL_PER_KG_FAT = 7200; // 体脂肪1kgのkcal
export const BASE_STEPS = 3000;      // 活動量にもともと含まれている歩数

// -------------------------------------------------------------
// 体の計算
// -------------------------------------------------------------

/** 基礎代謝（ミフリン・セントジョール式：今いちばん誤差が少ないと言われる式） */
export function calcBMR(profile, weight) {
  const base = 10 * weight + 6.25 * profile.height - 5 * profile.age;
  return profile.sex === 'male' ? base + 5 : base - 161;
}

/** その日の体重（その日以前で最後に記録した体重。無ければ設定の体重） */
export function getWeightOn(date) {
  const { days, profile } = getData();
  const keys = Object.keys(days).filter((k) => k <= date && days[k].weight).sort();
  return keys.length ? days[keys[keys.length - 1]].weight : profile.weight;
}

/** 1日の上限kcal を決める */
export function calcLimit(profile, settings, weight) {
  const bmr = calcBMR(profile, weight);
  const tdee = bmr * profile.activity;               // 運動なしの1日消費
  // これより下は食べなさすぎ（筋肉が落ちやすい）ライン
  const floor = Math.max(Math.round(bmr), profile.sex === 'male' ? 1500 : 1200);

  let limit;
  if (settings.limitMode === 'manual') {
    limit = Number(settings.manualLimit) || floor;
  } else {
    // 1週間で weeklyLoss kg 減らすのに必要な1日のマイナス分を引く
    limit = Math.max(tdee - (settings.weeklyLoss * KCAL_PER_KG_FAT) / 7, floor);
  }
  return {
    limit: Math.round(limit),
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    floor,
    tooLow: limit < floor, // 自分で決めた上限が低すぎる時 true
  };
}

// -------------------------------------------------------------
// 運動の計算
// -------------------------------------------------------------

/** 表から速さに合うMETsを出す（間の速さは比例で計算） */
function interp(table, x) {
  if (x <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [x1, y1] = table[i];
    const [x0, y0] = table[i - 1];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return table[table.length - 1][1];
}
export const walkingMets = (kmh) => interp(WALK_TABLE, kmh);
export const runningMets = (kmh) => interp(RUN_TABLE, kmh);

/**
 * 運動で増えた消費kcal
 * (METs − 1) にしているのは、安静時の分はすでに「基礎代謝×活動量」に入っているから
 */
export function exerciseKcal(mets, weight, minutes) {
  return Math.max(0, mets - 1) * weight * (minutes / 60) * 1.05;
}

/** 距離だけ分かるランニング（体重×距離×0.9 が安静分を引いた目安） */
export function runKcalByDistance(weight, km) {
  return weight * km * 0.9;
}

/**
 * 歩いた分の消費kcal（歩く時は 体重×距離×0.5 が安静分を引いた目安）
 * @param steps     歩数
 * @param distKm    iPhoneの「歩行+走行距離」(km)。あればこちらを優先（歩幅の推測より正確）
 * @param exKm      GPSで記録したラン・ウォークの距離(km) → 運動の方で数えるので引く
 */
export function stepsKcal({ steps, distKm, exKm = 0 }, weight, height) {
  const strideKm = (height * 0.45) / 100000;           // 歩幅(km) = 身長×0.45
  const walked = distKm > 0 ? distKm : (steps || 0) * strideKm;
  const baseKm = BASE_STEPS * strideKm;                 // ふだんの生活に入っている分
  const extraKm = Math.max(0, walked - exKm - baseKm);
  return extraKm * weight * 0.5;
}

/** iPhoneの消費カロリーにすでに入っている運動か（歩く・走るはiPhoneが数えている） */
function countedByPhone(ex) {
  return ex.phone || /ウォーキング|ランニング/.test(ex.name || '');
}

// -------------------------------------------------------------
// 食事の計算
// -------------------------------------------------------------

/** 食品シートの初期値 */
export function defaultFoodOpts(food) {
  return {
    qty: 1,
    grams: food.defaultG || 100,
    riceG: food.rice || 0,
    noodleMult: 1,
    soupRatio: 1,
  };
}

/** 選んだ量からkcalを計算 */
export function calcFoodKcal(food, o) {
  // 重さで量る食品
  if (food.per100) return (food.per100 * (o.grams || 0)) / 100;

  let one = food.kcal || 0;                                            // 具の分
  if (food.rice) one += (RICE_PER100 * (o.riceG || 0)) / 100;          // ごはんの分
  if (food.noodle) one += ((food.noodle[0] * food.noodle[1]) / 100) * (o.noodleMult ?? 1); // 麺の分
  if (food.soup) one += food.soup * (o.soupRatio ?? 1);                // スープの分
  return one * (o.qty || 1);
}

// -------------------------------------------------------------
// 1日のまとめ
// -------------------------------------------------------------

/** 指定日の数字を全部まとめて返す（ホーム・グラフで使う） */
export function summarizeDay(date) {
  const { profile, settings } = getData();
  const day = getDay(date);
  const weight = getWeightOn(date);
  const lim = calcLimit(profile, settings, weight);

  const intake = day.meals.reduce((a, m) => a + (m.kcal || 0), 0);
  const allEx = day.exercises.reduce((a, e) => a + (e.kcal || 0), 0);

  let base;      // 何もしなくても使う分
  let exercise;  // 運動
  let steps;     // 歩いた分
  let source;    // 'apple' = iPhoneの消費カロリーを使用 / 'estimate' = 計算で推測

  if (day.active > 0) {
    // ---- iPhoneの「アクティブエネルギー」がある日（いちばん正確） ----
    // 消費 = 基礎代謝 + 食事で使う分(10%) + iPhoneが測った活動 + iPhoneが数えていない運動(筋トレ等)
    source = 'apple';
    base = Math.round(lim.bmr + intake * 0.1);
    steps = day.active;
    exercise = day.exercises.filter((e) => !countedByPhone(e)).reduce((a, e) => a + (e.kcal || 0), 0);
  } else {
    // ---- ない日は計算で推測 ----
    source = 'estimate';
    base = lim.tdee;
    exercise = allEx;
    const exKm = day.exercises.reduce((a, e) => a + (e.distance || 0), 0);
    steps = stepsKcal({ steps: day.steps, distKm: day.distance, exKm }, weight, profile.height);
  }
  const burn = base + exercise + steps;
  const balance = intake - burn;

  return {
    date,
    weight,
    source,
    intake: Math.round(intake),
    exercise: Math.round(exercise),
    stepsCount: day.steps || 0,
    distance: day.distance || 0,
    active: day.active || 0,
    stepsKcal: Math.round(steps),
    base,
    burn: Math.round(burn),
    balance: Math.round(balance),
    kg: balance / KCAL_PER_KG_FAT,
    limit: lim.limit,
    floor: lim.floor,
    bmr: lim.bmr,
    remain: Math.round(lim.limit - intake),
    hasMeals: day.meals.length > 0,
  };
}

/** 「今日は痩せてるみたい」などの判定 */
export function verdict(s, isToday) {
  if (!s.hasMeals) {
    return { level: 'none', emoji: '🍽️', title: '食事を記録しよう', sub: '記録すると痩せてるか判定します' };
  }
  const g = Math.abs(Math.round(s.kg * 1000)); // 脂肪何グラム分か
  const pre = isToday ? 'このままなら ' : '';
  let v;
  if (s.balance <= -300) {
    v = { level: 'great', emoji: '🎉', title: '今日は痩せてるみたい！', sub: `${pre}脂肪 約${g}g 分マイナス` };
  } else if (s.balance < 0) {
    v = { level: 'good', emoji: '👍', title: '少し痩せる方向です', sub: `${pre}脂肪 約${g}g 分マイナス` };
  } else if (s.balance < 200) {
    v = { level: 'keep', emoji: '😐', title: 'ほぼキープです', sub: `${pre}約${g}g 分プラス` };
  } else {
    v = { level: 'bad', emoji: '😅', title: '今日は太りそう…', sub: `${pre}脂肪 約${g}g 分プラス。明日は控えめに` };
  }
  // 終わった日で、食べなさすぎの時は注意を出す
  if (!isToday && s.intake < s.floor * 0.8) {
    v.warn = `食べなさすぎかも（${s.floor}kcal 未満）。筋肉が落ちてリバウンドしやすくなります`;
  }
  if (s.intake > s.limit) v.over = s.intake - s.limit;
  return v;
}
