// =============================================================
// data/foods.js
// 日本でよく食べるごはんのカロリー表
//
// 数字のもと：
//  ・主食（ごはん・麺）は「日本食品標準成分表2020年版（八訂）」の100gあたりの値
//  ・料理は一般的な1人前の目安（チェーン店は公式値の近く）
//
// 各食品の書き方：
//  kcal   … 1人前の「具・おかず部分」のkcal
//  rice   … ごはん付きの料理なら、ふつうのごはんの量(g) → 画面でグラムを聞く
//  noodle … [100gあたりkcal, ゆでた麺の重さg] → 画面で並/大盛りを聞く
//  soup   … スープを全部飲んだ時のkcal → 画面で全部/半分/残すを聞く
//  per100 … 重さで量る食品（100gあたりkcal）→ 画面でグラムを聞く
// =============================================================

// ---- 主食の100gあたりkcal（八訂）----
export const RICE_PER100 = 156; // 精白米 めし
const UDON = 95;   // うどん ゆで
const SOBA = 130;  // そば ゆで
const CHUKA = 133; // 中華めん ゆで
const MUSHI = 162; // 蒸し中華めん（焼きそば）
const PASTA = 150; // スパゲッティ ゆで
const SOMEN = 114; // そうめん ゆで

// ---- 画面で選ぶボタンの候補 ----
export const RICE_PRESETS = [
  { label: '少なめ 100g', v: 100 },
  { label: '茶碗1杯 150g', v: 150 },
  { label: '普通盛り 200g', v: 200 },
  { label: '丼・定食 250g', v: 250 },
  { label: '大盛り 300g', v: 300 },
  { label: '特盛 400g', v: 400 },
];
export const GRAM_PRESETS = [50, 100, 150, 200, 300].map((g) => ({ label: `${g}g`, v: g }));
export const NOODLE_PRESETS = [
  { label: '少なめ', v: 0.7 },
  { label: '並', v: 1 },
  { label: '大盛り', v: 1.5 },
  { label: '特盛', v: 2 },
];
export const SOUP_PRESETS = [
  { label: '全部飲む', v: 1 },
  { label: '半分', v: 0.5 },
  { label: 'ほぼ残す', v: 0.2 },
];

// ---- カテゴリ ----
export const CATEGORIES = [
  { id: 'rice', label: '🍚 ごはん・丼' },
  { id: 'noodle', label: '🍜 麺' },
  { id: 'okazu', label: '🍖 おかず' },
  { id: 'western', label: '🍞 パン・洋食' },
  { id: 'conveni', label: '🏪 コンビニ・外食' },
  { id: 'snack', label: '🍰 おやつ・果物' },
  { id: 'drink', label: '🥤 飲み物・お酒' },
];

// ---- 食品リスト ----
// kw = 検索用のよみ・別名
export const FOODS = [
  // ===== ごはん・丼 =====
  { id: 'rice', cat: 'rice', name: '白ごはん', kw: 'ごはん ご飯 白米 ライス めし', per100: RICE_PER100, defaultG: 150, presets: 'rice' },
  { id: 'genmai', cat: 'rice', name: '玄米ごはん', kw: 'げんまい', per100: 152, defaultG: 150, presets: 'rice' },
  { id: 'curry', cat: 'rice', name: 'カレーライス', kw: 'かれー ココイチ', unit: '1皿', kcal: 330, rice: 250 },
  { id: 'katsucurry', cat: 'rice', name: 'カツカレー', kw: 'かつかれー', unit: '1皿', kcal: 700, rice: 250 },
  { id: 'hayashi', cat: 'rice', name: 'ハヤシライス', kw: 'はやし', unit: '1皿', kcal: 300, rice: 250 },
  { id: 'gyudon', cat: 'rice', name: '牛丼', kw: 'ぎゅうどん 吉野家 すき家 松屋', unit: '1杯', kcal: 260, rice: 260 },
  { id: 'butadon', cat: 'rice', name: '豚丼', kw: 'ぶたどん', unit: '1杯', kcal: 330, rice: 250 },
  { id: 'oyakodon', cat: 'rice', name: '親子丼', kw: 'おやこどん', unit: '1杯', kcal: 300, rice: 250 },
  { id: 'katsudon', cat: 'rice', name: 'カツ丼', kw: 'かつどん', unit: '1杯', kcal: 520, rice: 250 },
  { id: 'tendon', cat: 'rice', name: '天丼', kw: 'てんどん てんや', unit: '1杯', kcal: 400, rice: 250 },
  { id: 'kaisendon', cat: 'rice', name: '海鮮丼', kw: 'かいせんどん まぐろ', unit: '1杯', kcal: 200, rice: 250 },
  { id: 'unadon', cat: 'rice', name: 'うな丼', kw: 'うなどん うなぎ', unit: '1杯', kcal: 300, rice: 250 },
  { id: 'chukadon', cat: 'rice', name: '中華丼', kw: 'ちゅうかどん', unit: '1杯', kcal: 280, rice: 250 },
  { id: 'tenshinhan', cat: 'rice', name: '天津飯', kw: 'てんしんはん', unit: '1皿', kcal: 300, rice: 250 },
  { id: 'bibimbap', cat: 'rice', name: 'ビビンバ', kw: 'びびんば', unit: '1杯', kcal: 250, rice: 250 },
  { id: 'omurice', cat: 'rice', name: 'オムライス', kw: 'おむらいす', unit: '1皿', kcal: 380, rice: 220 },
  { id: 'chahan', cat: 'rice', name: 'チャーハン', kw: 'ちゃーはん 炒飯 焼き飯', unit: '1皿', kcal: 300, rice: 250 },
  { id: 'locomoco', cat: 'rice', name: 'ロコモコ', kw: 'ろこもこ', unit: '1皿', kcal: 450, rice: 220 },
  { id: 'dalbhat', cat: 'rice', name: 'ダルバート・豆カレー', kw: 'だるばーと だる 豆 ネパール', unit: '1皿', kcal: 350, rice: 250 },
  { id: 'tkg', cat: 'rice', name: '卵かけごはん', kw: 'たまごかけごはん tkg', unit: '1杯', kcal: 85, rice: 150 },
  { id: 'nattogohan', cat: 'rice', name: '納豆ごはん', kw: 'なっとうごはん', unit: '1杯', kcal: 100, rice: 150 },
  { id: 'ochazuke', cat: 'rice', name: 'お茶漬け', kw: 'おちゃづけ', unit: '1杯', kcal: 25, rice: 150 },
  { id: 'zosui', cat: 'rice', name: '雑炊・おかゆ', kw: 'ぞうすい おかゆ', unit: '1杯', kcal: 60, rice: 100 },
  { id: 'onigiri_sake', cat: 'rice', name: 'おにぎり（鮭）', kw: 'おにぎり おむすび しゃけ', unit: '1個', kcal: 180 },
  { id: 'onigiri_ume', cat: 'rice', name: 'おにぎり（梅・昆布）', kw: 'おにぎり うめ こんぶ', unit: '1個', kcal: 170 },
  { id: 'onigiri_tuna', cat: 'rice', name: 'おにぎり（ツナマヨ）', kw: 'おにぎり つなまよ', unit: '1個', kcal: 230 },
  { id: 'inari', cat: 'rice', name: 'いなり寿司', kw: 'いなりずし', unit: '1個', kcal: 85 },
  { id: 'sushi', cat: 'rice', name: '寿司（にぎり）', kw: 'すし にぎり', unit: '1貫', kcal: 50 },
  { id: 'sushi_sara', cat: 'rice', name: '回転寿司（1皿2貫）', kw: 'すし かいてんずし スシロー くら寿司 はま寿司', unit: '1皿', kcal: 100 },
  { id: 'makizushi', cat: 'rice', name: '巻き寿司・太巻き', kw: 'まきずし ふとまき', unit: '1切れ', kcal: 70 },

  // ===== 麺 =====
  { id: 'kakeudon', cat: 'noodle', name: 'かけうどん', kw: 'うどん 丸亀 はなまる', unit: '1杯', noodle: [UDON, 240], soup: 40 },
  { id: 'kitsuneudon', cat: 'noodle', name: 'きつねうどん', kw: 'うどん きつね', unit: '1杯', kcal: 130, noodle: [UDON, 240], soup: 40 },
  { id: 'nikuudon', cat: 'noodle', name: '肉うどん', kw: 'うどん にく', unit: '1杯', kcal: 200, noodle: [UDON, 240], soup: 40 },
  { id: 'tenudon', cat: 'noodle', name: '天ぷらうどん', kw: 'うどん てんぷら', unit: '1杯', kcal: 200, noodle: [UDON, 240], soup: 40 },
  { id: 'tsukimiudon', cat: 'noodle', name: '月見うどん', kw: 'うどん つきみ', unit: '1杯', kcal: 80, noodle: [UDON, 240], soup: 40 },
  { id: 'curryudon', cat: 'noodle', name: 'カレーうどん', kw: 'うどん かれー', unit: '1杯', kcal: 200, noodle: [UDON, 240], soup: 120 },
  { id: 'kamatama', cat: 'noodle', name: '釜玉うどん', kw: 'うどん かまたま', unit: '1杯', kcal: 100, noodle: [UDON, 240] },
  { id: 'zaruudon', cat: 'noodle', name: 'ざるうどん・ぶっかけ', kw: 'うどん ざる ぶっかけ', unit: '1杯', kcal: 40, noodle: [UDON, 240] },
  { id: 'yakiudon', cat: 'noodle', name: '焼うどん', kw: 'やきうどん', unit: '1皿', kcal: 250, noodle: [UDON, 240] },
  { id: 'kakesoba', cat: 'noodle', name: 'かけそば', kw: 'そば 蕎麦', unit: '1杯', noodle: [SOBA, 200], soup: 40 },
  { id: 'zarusoba', cat: 'noodle', name: 'ざるそば・もりそば', kw: 'そば ざる もり', unit: '1枚', kcal: 40, noodle: [SOBA, 200] },
  { id: 'tensoba', cat: 'noodle', name: '天ぷらそば', kw: 'そば てんぷら', unit: '1杯', kcal: 200, noodle: [SOBA, 200], soup: 40 },
  { id: 'tanukisoba', cat: 'noodle', name: 'たぬき・きつねそば', kw: 'そば たぬき きつね', unit: '1杯', kcal: 120, noodle: [SOBA, 200], soup: 40 },
  { id: 'ramen_shoyu', cat: 'noodle', name: 'ラーメン（しょうゆ）', kw: 'らーめん 醤油 中華そば', unit: '1杯', kcal: 100, noodle: [CHUKA, 230], soup: 150 },
  { id: 'ramen_shio', cat: 'noodle', name: 'ラーメン（塩）', kw: 'らーめん しお', unit: '1杯', kcal: 90, noodle: [CHUKA, 230], soup: 120 },
  { id: 'ramen_miso', cat: 'noodle', name: 'ラーメン（みそ）', kw: 'らーめん 味噌', unit: '1杯', kcal: 120, noodle: [CHUKA, 230], soup: 250 },
  { id: 'ramen_tonkotsu', cat: 'noodle', name: 'ラーメン（豚骨）', kw: 'らーめん とんこつ 博多 一蘭 一風堂', unit: '1杯', kcal: 100, noodle: [CHUKA, 230], soup: 220 },
  { id: 'ramen_iekei', cat: 'noodle', name: '家系ラーメン', kw: 'らーめん いえけい', unit: '1杯', kcal: 200, noodle: [CHUKA, 230], soup: 380 },
  { id: 'ramen_jiro', cat: 'noodle', name: '二郎系ラーメン', kw: 'らーめん じろう', unit: '1杯', kcal: 450, noodle: [CHUKA, 500], soup: 400 },
  { id: 'tsukemen', cat: 'noodle', name: 'つけ麺', kw: 'つけめん', unit: '1杯', kcal: 100, noodle: [CHUKA, 350], soup: 200, soupLabel: 'つけ汁' },
  { id: 'tantanmen', cat: 'noodle', name: '担々麺', kw: 'たんたんめん', unit: '1杯', kcal: 150, noodle: [CHUKA, 230], soup: 300 },
  { id: 'champon', cat: 'noodle', name: 'ちゃんぽん', kw: 'ちゃんぽん リンガーハット', unit: '1杯', kcal: 250, noodle: [CHUKA, 250], soup: 150 },
  { id: 'hiyashi', cat: 'noodle', name: '冷やし中華', kw: 'ひやしちゅうか', unit: '1皿', kcal: 220, noodle: [CHUKA, 200] },
  { id: 'yakisoba', cat: 'noodle', name: '焼きそば', kw: 'やきそば', unit: '1皿', kcal: 300, noodle: [MUSHI, 150] },
  { id: 'pasta_meat', cat: 'noodle', name: 'パスタ（ミートソース）', kw: 'ぱすた すぱげってぃ みーと サイゼリヤ', unit: '1皿', kcal: 250, noodle: [PASTA, 230] },
  { id: 'pasta_carbo', cat: 'noodle', name: 'パスタ（カルボナーラ）', kw: 'ぱすた かるぼなーら', unit: '1皿', kcal: 420, noodle: [PASTA, 230] },
  { id: 'pasta_cream', cat: 'noodle', name: 'パスタ（クリーム系）', kw: 'ぱすた くりーむ', unit: '1皿', kcal: 400, noodle: [PASTA, 230] },
  { id: 'pasta_pepe', cat: 'noodle', name: 'パスタ（ペペロンチーノ）', kw: 'ぱすた ぺぺろんちーの', unit: '1皿', kcal: 160, noodle: [PASTA, 230] },
  { id: 'pasta_tomato', cat: 'noodle', name: 'パスタ（トマトソース）', kw: 'ぱすた とまと', unit: '1皿', kcal: 180, noodle: [PASTA, 230] },
  { id: 'pasta_wafu', cat: 'noodle', name: 'パスタ（たらこ・和風）', kw: 'ぱすた たらこ めんたいこ わふう', unit: '1皿', kcal: 180, noodle: [PASTA, 230] },
  { id: 'napolitan', cat: 'noodle', name: 'ナポリタン', kw: 'なぽりたん', unit: '1皿', kcal: 250, noodle: [PASTA, 230] },
  { id: 'somen', cat: 'noodle', name: 'そうめん', kw: 'そうめん ひやむぎ', unit: '1人前', kcal: 40, noodle: [SOMEN, 270] },

  // ===== おかず =====
  { id: 'karaage', cat: 'okazu', name: '唐揚げ', kw: 'からあげ', unit: '1個', kcal: 70 },
  { id: 'tonkatsu', cat: 'okazu', name: 'とんかつ（ロース）', kw: 'とんかつ かつ', unit: '1枚', kcal: 450 },
  { id: 'hirekatsu', cat: 'okazu', name: 'ヒレカツ', kw: 'ひれかつ', unit: '1枚', kcal: 300 },
  { id: 'chickenkatsu', cat: 'okazu', name: 'チキンカツ', kw: 'ちきんかつ', unit: '1枚', kcal: 350 },
  { id: 'ebifry', cat: 'okazu', name: 'エビフライ', kw: 'えびふらい', unit: '1本', kcal: 90 },
  { id: 'croquette', cat: 'okazu', name: 'コロッケ', kw: 'ころっけ', unit: '1個', kcal: 160 },
  { id: 'menchi', cat: 'okazu', name: 'メンチカツ', kw: 'めんちかつ', unit: '1個', kcal: 260 },
  { id: 'tempura', cat: 'okazu', name: '天ぷら盛り合わせ', kw: 'てんぷら', unit: '1人前', kcal: 400 },
  { id: 'hamburg', cat: 'okazu', name: 'ハンバーグ', kw: 'はんばーぐ', unit: '1個(150g)', kcal: 400 },
  { id: 'shogayaki', cat: 'okazu', name: '豚の生姜焼き', kw: 'しょうがやき', unit: '1人前', kcal: 350 },
  { id: 'yasaiitame', cat: 'okazu', name: '野菜炒め', kw: 'やさいいため', unit: '1人前', kcal: 250 },
  { id: 'mabo', cat: 'okazu', name: '麻婆豆腐', kw: 'まーぼーどうふ', unit: '1人前', kcal: 300 },
  { id: 'subuta', cat: 'okazu', name: '酢豚', kw: 'すぶた', unit: '1人前', kcal: 450 },
  { id: 'ebichili', cat: 'okazu', name: 'エビチリ', kw: 'えびちり', unit: '1人前', kcal: 250 },
  { id: 'hoikoro', cat: 'okazu', name: '回鍋肉', kw: 'ほいこーろー', unit: '1人前', kcal: 400 },
  { id: 'gyoza', cat: 'okazu', name: '餃子', kw: 'ぎょうざ 王将', unit: '1個', kcal: 45 },
  { id: 'momo', cat: 'okazu', name: 'モモ（ネパール餃子）', kw: 'もも', unit: '1個', kcal: 45 },
  { id: 'harumaki', cat: 'okazu', name: '春巻き', kw: 'はるまき', unit: '1本', kcal: 150 },
  { id: 'nikujaga', cat: 'okazu', name: '肉じゃが', kw: 'にくじゃが', unit: '1人前', kcal: 300 },
  { id: 'nimono', cat: 'okazu', name: '筑前煮・煮物', kw: 'にもの ちくぜんに', unit: '1人前', kcal: 180 },
  { id: 'sake', cat: 'okazu', name: '焼き魚（鮭）', kw: 'やきざかな しゃけ さけ', unit: '1切れ', kcal: 130 },
  { id: 'saba', cat: 'okazu', name: 'さば（塩焼き・みそ煮）', kw: 'さば 鯖', unit: '1切れ', kcal: 250 },
  { id: 'sashimi', cat: 'okazu', name: '刺身盛り合わせ', kw: 'さしみ', unit: '1人前', kcal: 150 },
  { id: 'yakitori', cat: 'okazu', name: '焼き鳥', kw: 'やきとり', unit: '1本', kcal: 90 },
  { id: 'karubi', cat: 'okazu', name: '焼肉（カルビ）', kw: 'やきにく かるび', per100: 450, defaultG: 100 },
  { id: 'rosu', cat: 'okazu', name: '焼肉（ロース・ハラミ）', kw: 'やきにく ろーす はらみ', per100: 300, defaultG: 100 },
  { id: 'steak', cat: 'okazu', name: 'ステーキ（輸入牛）', kw: 'すてーき', per100: 300, defaultG: 150 },
  { id: 'mune', cat: 'okazu', name: '鶏むね肉（皮なし・生の重さ）', kw: 'とりむね むねにく ささみ', per100: 105, defaultG: 100 },
  { id: 'momoniku', cat: 'okazu', name: '鶏もも肉（皮つき・生の重さ）', kw: 'とりもも ももにく', per100: 190, defaultG: 100 },
  { id: 'butaniku', cat: 'okazu', name: '豚ロース（生の重さ）', kw: 'ぶたにく ぶたろーす', per100: 248, defaultG: 100 },
  { id: 'sukiyaki', cat: 'okazu', name: 'すき焼き', kw: 'すきやき', unit: '1人前', kcal: 700 },
  { id: 'nabe', cat: 'okazu', name: '鍋（寄せ鍋・しゃぶしゃぶ）', kw: 'なべ よせなべ しゃぶしゃぶ', unit: '1人前', kcal: 400 },
  { id: 'oden', cat: 'okazu', name: 'おでん', kw: 'おでん', unit: '1品', kcal: 60 },
  { id: 'okonomi', cat: 'okazu', name: 'お好み焼き', kw: 'おこのみやき', unit: '1枚', kcal: 600 },
  { id: 'takoyaki', cat: 'okazu', name: 'たこ焼き', kw: 'たこやき 銀だこ', unit: '1個', kcal: 45 },
  { id: 'misoshiru', cat: 'okazu', name: 'みそ汁', kw: 'みそしる', unit: '1杯', kcal: 40 },
  { id: 'tonjiru', cat: 'okazu', name: '豚汁', kw: 'とんじる ぶたじる', unit: '1杯', kcal: 150 },
  { id: 'tofu', cat: 'okazu', name: '冷奴・湯豆腐', kw: 'ひややっこ とうふ', unit: '1人前(150g)', kcal: 85 },
  { id: 'natto', cat: 'okazu', name: '納豆', kw: 'なっとう', unit: '1パック', kcal: 95 },
  { id: 'egg', cat: 'okazu', name: 'ゆで卵・生卵', kw: 'たまご ゆでたまご', unit: '1個', kcal: 75 },
  { id: 'medamayaki', cat: 'okazu', name: '目玉焼き', kw: 'めだまやき', unit: '1個', kcal: 100 },
  { id: 'tamagoyaki', cat: 'okazu', name: '卵焼き', kw: 'たまごやき', unit: '2切れ', kcal: 110 },
  { id: 'salad', cat: 'okazu', name: 'サラダ（ドレッシング込み）', kw: 'さらだ', unit: '1皿', kcal: 100 },
  { id: 'potesara', cat: 'okazu', name: 'ポテトサラダ', kw: 'ぽてとさらだ', unit: '1人前', kcal: 180 },
  { id: 'tsukemono', cat: 'okazu', name: 'キムチ・漬物', kw: 'きむち つけもの', unit: '1皿', kcal: 20 },
  { id: 'edamame', cat: 'okazu', name: '枝豆', kw: 'えだまめ', unit: '1皿(60g)', kcal: 75 },

  // ===== パン・洋食 =====
  { id: 'shokupan', cat: 'western', name: '食パン（6枚切り）', kw: 'しょくぱん トースト', unit: '1枚', kcal: 150 },
  { id: 'butter', cat: 'western', name: 'バター・マーガリン', kw: 'ばたー まーがりん', unit: '10g', kcal: 70 },
  { id: 'jam', cat: 'western', name: 'ジャム', kw: 'じゃむ', unit: '大さじ1', kcal: 40 },
  { id: 'rollpan', cat: 'western', name: 'ロールパン', kw: 'ろーるぱん', unit: '1個', kcal: 95 },
  { id: 'croissant', cat: 'western', name: 'クロワッサン', kw: 'くろわっさん', unit: '1個', kcal: 160 },
  { id: 'melonpan', cat: 'western', name: 'メロンパン', kw: 'めろんぱん', unit: '1個', kcal: 350 },
  { id: 'anpan', cat: 'western', name: 'あんぱん', kw: 'あんぱん', unit: '1個', kcal: 280 },
  { id: 'currypan', cat: 'western', name: 'カレーパン', kw: 'かれーぱん', unit: '1個', kcal: 320 },
  { id: 'sandwich', cat: 'western', name: 'サンドイッチ', kw: 'さんどいっち', unit: '1パック', kcal: 300 },
  { id: 'naan', cat: 'western', name: 'ナン（インドカレー店）', kw: 'なん', unit: '1枚', kcal: 400 },
  { id: 'indocurry', cat: 'western', name: 'インドカレー（ルーのみ）', kw: 'いんどかれー ばたーちきん', unit: '1皿', kcal: 300 },
  { id: 'pizza', cat: 'western', name: 'ピザ（Mサイズ1切れ）', kw: 'ぴざ', unit: '1切れ', kcal: 200 },
  { id: 'gratin', cat: 'western', name: 'グラタン・ドリア', kw: 'ぐらたん どりあ', unit: '1皿', kcal: 550 },
  { id: 'stew', cat: 'western', name: 'シチュー', kw: 'しちゅー', unit: '1皿', kcal: 350 },
  { id: 'cornsoup', cat: 'western', name: 'コーンスープ', kw: 'こーんすーぷ ぽたーじゅ', unit: '1杯', kcal: 120 },
  { id: 'hotcake', cat: 'western', name: 'ホットケーキ（2枚）', kw: 'ほっとけーき ぱんけーき', unit: '1皿', kcal: 450 },
  { id: 'cereal', cat: 'western', name: 'シリアル（牛乳込み）', kw: 'しりある ぐらのーら', unit: '1杯', kcal: 250 },

  // ===== コンビニ・外食 =====
  { id: 'mac_hamburger', cat: 'conveni', name: 'ハンバーガー（マック）', kw: 'まっく まくど はんばーがー', unit: '1個', kcal: 256 },
  { id: 'mac_cheese', cat: 'conveni', name: 'チーズバーガー（マック）', kw: 'まっく ちーずばーがー', unit: '1個', kcal: 307 },
  { id: 'mac_bigmac', cat: 'conveni', name: 'ビッグマック', kw: 'まっく びっぐまっく', unit: '1個', kcal: 525 },
  { id: 'mac_teri', cat: 'conveni', name: 'てりやきマックバーガー', kw: 'まっく てりやき', unit: '1個', kcal: 477 },
  { id: 'mac_potato', cat: 'conveni', name: 'フライドポテト（M）', kw: 'まっく ぽてと', unit: '1個', kcal: 409 },
  { id: 'mac_nugget', cat: 'conveni', name: 'チキンナゲット（5個）', kw: 'まっく なげっと', unit: '1箱', kcal: 270 },
  { id: 'kfc', cat: 'conveni', name: 'フライドチキン（ケンタ）', kw: 'けんたっきー けんた ふらいどちきん', unit: '1ピース', kcal: 237 },
  { id: 'famichiki', cat: 'conveni', name: 'ファミチキ・からあげ棒', kw: 'ふぁみちき ななちき ホットスナック', unit: '1個', kcal: 250 },
  { id: 'karaagekun', cat: 'conveni', name: 'からあげクン', kw: 'からあげくん ローソン', unit: '1パック', kcal: 220 },
  { id: 'saladchicken', cat: 'conveni', name: 'サラダチキン', kw: 'さらだちきん', unit: '1個', kcal: 110 },
  { id: 'nikuman', cat: 'conveni', name: '肉まん', kw: 'にくまん', unit: '1個', kcal: 230 },
  { id: 'anman', cat: 'conveni', name: 'あんまん', kw: 'あんまん', unit: '1個', kcal: 280 },
  { id: 'bento_makunouchi', cat: 'conveni', name: 'コンビニ弁当（幕の内）', kw: 'べんとう まくのうち', unit: '1個', kcal: 700 },
  { id: 'bento_karaage', cat: 'conveni', name: '唐揚げ弁当', kw: 'べんとう からあげ', unit: '1個', kcal: 850 },
  { id: 'bento_nori', cat: 'conveni', name: 'のり弁', kw: 'べんとう のりべん ほっともっと', unit: '1個', kcal: 750 },
  { id: 'cupnoodle', cat: 'conveni', name: 'カップヌードル', kw: 'かっぷめん かっぷらーめん', unit: '1個', kcal: 351 },
  { id: 'donbei', cat: 'conveni', name: 'カップうどん・そば', kw: 'かっぷめん どん兵衛 赤いきつね 緑のたぬき', unit: '1個', kcal: 420 },
  { id: 'cupyakisoba', cat: 'conveni', name: 'カップ焼きそば（普通）', kw: 'かっぷやきそば ペヤング UFO', unit: '1個', kcal: 550 },
  { id: 'jelly', cat: 'conveni', name: 'ゼリー飲料', kw: 'ぜりー ウイダー', unit: '1個', kcal: 180 },
  { id: 'proteinbar', cat: 'conveni', name: 'プロテインバー', kw: 'ぷろていんばー', unit: '1本', kcal: 200 },

  // ===== おやつ・果物 =====
  { id: 'chips', cat: 'snack', name: 'ポテトチップス（1袋60g）', kw: 'ぽてとちっぷす ぽてち', unit: '1袋', kcal: 336 },
  { id: 'choco', cat: 'snack', name: '板チョコ（50g）', kw: 'ちょこれーと', unit: '1枚', kcal: 279 },
  { id: 'icecream', cat: 'snack', name: 'アイス（カップ）', kw: 'あいす', unit: '1個', kcal: 200 },
  { id: 'softcream', cat: 'snack', name: 'ソフトクリーム', kw: 'そふとくりーむ', unit: '1個', kcal: 250 },
  { id: 'cake', cat: 'snack', name: 'ショートケーキ', kw: 'けーき', unit: '1個', kcal: 350 },
  { id: 'choux', cat: 'snack', name: 'シュークリーム', kw: 'しゅーくりーむ', unit: '1個', kcal: 230 },
  { id: 'donut', cat: 'snack', name: 'ドーナツ', kw: 'どーなつ ミスド', unit: '1個', kcal: 250 },
  { id: 'dorayaki', cat: 'snack', name: 'どら焼き・大福', kw: 'どらやき だいふく 和菓子', unit: '1個', kcal: 230 },
  { id: 'senbei', cat: 'snack', name: 'せんべい', kw: 'せんべい', unit: '1枚', kcal: 40 },
  { id: 'cookie', cat: 'snack', name: 'クッキー・ビスケット', kw: 'くっきー びすけっと', unit: '1枚', kcal: 40 },
  { id: 'nuts', cat: 'snack', name: 'ナッツ（ひとつかみ25g）', kw: 'なっつ あーもんど', unit: '1回', kcal: 150 },
  { id: 'candy', cat: 'snack', name: '飴・グミ', kw: 'あめ ぐみ', unit: '1個', kcal: 20 },
  { id: 'banana', cat: 'snack', name: 'バナナ', kw: 'ばなな', unit: '1本', kcal: 86 },
  { id: 'apple', cat: 'snack', name: 'りんご', kw: 'りんご', unit: '1個', kcal: 130 },
  { id: 'mikan', cat: 'snack', name: 'みかん', kw: 'みかん', unit: '1個', kcal: 40 },
  { id: 'yogurt', cat: 'snack', name: 'ヨーグルト（加糖）', kw: 'よーぐると', unit: '1個', kcal: 90 },
  { id: 'yogurt_plain', cat: 'snack', name: 'ヨーグルト（無糖）', kw: 'よーぐると むとう', per100: 56, defaultG: 100 },

  // ===== 飲み物・お酒 =====
  { id: 'water', cat: 'drink', name: '水・お茶・ブラックコーヒー', kw: 'みず おちゃ こーひー', unit: '1杯', kcal: 0 },
  { id: 'beer350', cat: 'drink', name: 'ビール（350ml缶）', kw: 'びーる', unit: '1本', kcal: 140 },
  { id: 'beer500', cat: 'drink', name: 'ビール（500ml・中ジョッキ）', kw: 'びーる なまびーる じょっき', unit: '1杯', kcal: 200 },
  { id: 'chuhai', cat: 'drink', name: 'チューハイ・サワー（350ml）', kw: 'ちゅーはい さわー', unit: '1本', kcal: 150 },
  { id: 'strong', cat: 'drink', name: 'ストロング系（350ml）', kw: 'すとろんぐ', unit: '1本', kcal: 200 },
  { id: 'highball', cat: 'drink', name: 'ハイボール', kw: 'はいぼーる', unit: '1杯', kcal: 70 },
  { id: 'shochu', cat: 'drink', name: '焼酎（水割り）', kw: 'しょうちゅう', unit: '1杯', kcal: 70 },
  { id: 'sake_drink', cat: 'drink', name: '日本酒（1合）', kw: 'にほんしゅ', unit: '1合', kcal: 190 },
  { id: 'wine', cat: 'drink', name: 'ワイン（グラス）', kw: 'わいん', unit: '1杯', kcal: 85 },
  { id: 'cola', cat: 'drink', name: 'コーラ・炭酸（500ml）', kw: 'こーら じゅーす たんさん', unit: '1本', kcal: 225 },
  { id: 'sports', cat: 'drink', name: 'スポーツドリンク（500ml）', kw: 'ぽかり あくえりあす', unit: '1本', kcal: 125 },
  { id: 'oj', cat: 'drink', name: 'オレンジジュース（200ml）', kw: 'じゅーす おれんじ', unit: '1杯', kcal: 90 },
  { id: 'milk', cat: 'drink', name: '牛乳（200ml）', kw: 'ぎゅうにゅう みるく', unit: '1杯', kcal: 125 },
  { id: 'soymilk', cat: 'drink', name: '豆乳（200ml）', kw: 'とうにゅう', unit: '1杯', kcal: 120 },
  { id: 'latte', cat: 'drink', name: 'カフェラテ（M）', kw: 'かふぇらて すたば', unit: '1杯', kcal: 150 },
  { id: 'frappe', cat: 'drink', name: 'フラペチーノ', kw: 'ふらぺちーの すたば', unit: '1杯', kcal: 350 },
  { id: 'cancoffee', cat: 'drink', name: '缶コーヒー（加糖）', kw: 'かんこーひー', unit: '1本', kcal: 70 },
  { id: 'tapioca', cat: 'drink', name: 'タピオカミルクティー', kw: 'たぴおか', unit: '1杯', kcal: 350 },
  { id: 'chai', cat: 'drink', name: 'チャイ・ミルクティー', kw: 'ちゃい みるくてぃー', unit: '1杯', kcal: 100 },
  { id: 'protein', cat: 'drink', name: 'プロテイン（水で1杯）', kw: 'ぷろていん', unit: '1杯', kcal: 110 },
  { id: 'energy', cat: 'drink', name: 'エナジードリンク', kw: 'えなじー レッドブル モンスター', unit: '1本', kcal: 115 },
];
