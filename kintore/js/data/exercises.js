// =============================================================
// data/exercises.js
// 運動のMETs（メッツ）表
// 数字のもと：国立健康・栄養研究所「改訂版 身体活動のメッツ(METs)表」
// METs = 安静にしている時の何倍エネルギーを使うか
// =============================================================

// ウォーキング：速さ(km/h) → METs
export const WALK_TABLE = [
  [3.2, 2.8], [4.0, 3.0], [4.8, 3.5], [5.6, 4.3], [6.4, 5.0], [7.2, 7.0],
];

// ランニング：速さ(km/h) → METs
export const RUN_TABLE = [
  [6.4, 6.0], [8.0, 8.3], [8.4, 9.0], [9.7, 9.8], [10.8, 10.5], [11.3, 11.0],
  [12.1, 11.8], [12.9, 11.8], [13.8, 12.3], [14.5, 12.8], [16.1, 14.5], [17.7, 16.0], [19.3, 19.0],
];

// ウォーキングの速さボタン
export const WALK_SPEEDS = [
  { label: 'ゆっくり', v: 3.2 },
  { label: 'ふつう', v: 4.0 },
  { label: 'やや速い', v: 5.6 },
  { label: '早歩き', v: 6.4 },
];

// その他の運動（時間だけ聞く）
export const OTHER_EXERCISES = [
  { id: 'bike_slow', name: '自転車（ゆっくり）', ic: '🚲', mets: 4.0 },
  { id: 'bike', name: '自転車（ふつう〜速め）', ic: '🚴', mets: 6.8 },
  { id: 'stairs', name: '階段のぼり', ic: '🪜', mets: 8.0 },
  { id: 'muscle_light', name: '筋トレ（軽め・自重）', ic: '💪', mets: 3.5 },
  { id: 'muscle_hard', name: '筋トレ（きつめ・ジム）', ic: '🏋️', mets: 6.0 },
  { id: 'hiit', name: 'HIIT・サーキット', ic: '🔥', mets: 8.0 },
  { id: 'jumprope', name: '縄跳び', ic: '🪢', mets: 11.8 },
  { id: 'swim_slow', name: '水泳（ゆっくり）', ic: '🏊', mets: 6.0 },
  { id: 'swim', name: '水泳（クロール ふつう）', ic: '🏊‍♂️', mets: 8.3 },
  { id: 'yoga', name: 'ヨガ', ic: '🧘', mets: 2.5 },
  { id: 'stretch', name: 'ストレッチ', ic: '🤸', mets: 2.3 },
  { id: 'aerobics', name: 'エアロビ・ダンス', ic: '💃', mets: 7.3 },
  { id: 'hiking', name: '登山・ハイキング', ic: '⛰️', mets: 7.3 },
  { id: 'soccer', name: 'サッカー・フットサル', ic: '⚽', mets: 7.0 },
  { id: 'basket', name: 'バスケットボール', ic: '🏀', mets: 6.5 },
  { id: 'tennis', name: 'テニス', ic: '🎾', mets: 7.3 },
  { id: 'badminton', name: 'バドミントン', ic: '🏸', mets: 5.5 },
  { id: 'tabletennis', name: '卓球', ic: '🏓', mets: 4.0 },
  { id: 'baseball', name: '野球・ソフトボール', ic: '⚾', mets: 5.0 },
  { id: 'golf', name: 'ゴルフ（歩き）', ic: '⛳', mets: 4.8 },
  { id: 'bowling', name: 'ボウリング', ic: '🎳', mets: 3.8 },
  { id: 'cleaning', name: '掃除・片付け', ic: '🧹', mets: 3.3 },
  { id: 'carwash', name: '洗車・車いじり', ic: '🚗', mets: 3.5 },
  { id: 'shopping', name: '買い物（歩き回る）', ic: '🛒', mets: 2.3 },
];
