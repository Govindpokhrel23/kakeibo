// =============================================================
// services/gemini.js
// Google Gemini（無料APIキー）で、文字や写真からカロリーを計算する
// ・APIキーは iPhone の中だけに保存
// ・送るのは「入力した文字」と「選んだ写真（小さくしたもの）」だけ
// =============================================================
import { getData } from '../storage.js';

// 使うモデル（上から順に試す。古くなって使えない時は次へ）
// ※ かけ坊と同じモデル名にそろえている
const MODELS = ['gemini-flash-latest', 'gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-flash-lite-latest', 'gemini-2.5-flash'];

/** APIキー：筋トレの設定 → 無ければ かけ坊のキー（同じiPhone内の localStorage "gemini_key"） */
function getKey() {
  const own = getData().settings.geminiKey;
  if (own) return own;
  try { return localStorage.getItem('gemini_key') || ''; } catch { return ''; }
}

/** かけ坊が「うまく動いたモデル」として覚えているもの */
function kakeiboGoodModel() {
  try { return localStorage.getItem('gemini_good') || ''; } catch { return ''; }
}

const API = 'https://generativelanguage.googleapis.com/v1beta/models';

// AIへの指示文
const PROMPT = `あなたは日本の管理栄養士です。ユーザーが食べたものの摂取カロリーを、できるだけ正確に見積もってください。
ルール：
- 日本食品標準成分表2020年版（八訂）と、日本のチェーン店（吉野家・マクドナルド・コンビニ等）の公式カロリーを基準にする
- 料理ごとに分けて出す（例：牛丼とみそ汁は別々）
- 量の指定（大盛り・2個・ごはん200g など）があれば必ず反映する
- 量が分からない時は、日本の一般的な1人前で計算し、amount にその前提を書く（例：ごはん250gとして）
- 写真がある時は、器の大きさや量を見て判断する
- 出力はJSONだけ：{"items":[{"name":"料理名","amount":"量の説明","kcal":整数}],"comment":"20文字以内の一言"}`;

/**
 * 食べたものからkcalを見積もる
 * @param {{text?:string, file?:File}} param
 * @returns {Promise<{items:{name,amount,kcal}[], comment:string}>}
 */
export { getKey };

export async function estimateMeal({ text, file }) {
  const { geminiModel } = getData().settings;
  const geminiKey = getKey();
  if (!geminiKey) throw new Error('設定でGeminiのAPIキーを入れてください');

  // 送る中身をつくる
  const parts = [{ text: `${PROMPT}\n\n食べたもの：${text || '（写真から判断してください）'}` }];
  if (file) {
    const img = await fileToJpegBase64(file, 1024);
    parts.push({ inline_data: { mime_type: 'image/jpeg', data: img } });
  }
  const body = JSON.stringify({
    contents: [{ parts }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  });

  // モデルを順番に試す
  // 自分で指定したモデル → かけ坊で動いたモデル → 決まった順番（重なりは消す）
  const models = [...new Set([geminiModel, kakeiboGoodModel(), ...MODELS].filter(Boolean))];
  let lastErr = null;
  for (const model of models) {
    let res;
    try {
      res = await fetch(`${API}/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiKey },
        body,
      });
    } catch {
      throw new Error('AIにつながりませんでした（電波を確認してください）');
    }
    if (res.status === 404) { lastErr = new Error(`モデル ${model} が見つかりません`); continue; }
    if (res.status === 429) throw new Error('無料枠の回数制限です。少し待ってからもう一度');
    if (res.status === 400 || res.status === 403) throw new Error('APIキーが正しくないようです（設定を確認）');
    if (!res.ok) { lastErr = new Error(`AIエラー（${res.status}）`); continue; }

    const json = await res.json();
    const raw = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    return parseResult(raw);
  }
  throw lastErr || new Error('AIにつながりませんでした');
}

/** AIの返事（JSON）を安全に読み取る */
function parseResult(raw) {
  // ```json ... ``` で囲まれていても読めるように中身だけ取り出す
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) throw new Error('AIの返事が読み取れませんでした。もう一度試してください');
  const obj = JSON.parse(m[0]);
  const items = (obj.items || [])
    .map((it) => ({
      name: String(it.name || '不明な料理').slice(0, 40),
      amount: String(it.amount || '').slice(0, 60),
      kcal: Math.max(0, Math.round(Number(it.kcal) || 0)),
    }))
    .filter((it) => it.name);
  if (!items.length) throw new Error('料理が見つかりませんでした。文字で詳しく書いてみてください');
  return { items, comment: String(obj.comment || '').slice(0, 40) };
}

/** 写真を小さくしてJPEG（base64）にする（通信量を減らすため） */
async function fileToJpegBase64(file, maxSize) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
  return dataUrl.split(',')[1]; // "data:image/jpeg;base64," を外す
}
