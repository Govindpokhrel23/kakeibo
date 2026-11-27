/* =====================================================================
   cooking/recipe-ai.js — AI（Gemini）で「食材の整理」と「料理の提案」をする
   ---------------------------------------------------------------------
   ・classify()：レシートの品目名（例「国産若鶏もも肉 280g」）を
                 食材名・種類・使い切るまでの日数に整理する（1回聞いた名前は覚える）
   ・suggest() ：残っている食材から、作れる料理を3つ考えてもらう
   ・AIが使えない時（キー未設定・無料枠切れ・圏外）は、内蔵レシピから探す
   index.html の aiRun()／AI を使う（レシート読み取りと同じAPIキー・無料枠）。
   グローバル変数 RecipeAI を作る。
   ===================================================================== */
"use strict";

const RecipeAI = (() => {
  /* 料理の提案は、レシート読み取りより少し賢いモデルを先に使う（無料枠の範囲） */
  const RECIPE_MODELS = ["gemini-3.8-flash", "gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
  const CLASSIFY_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-3.8-flash"];
  const KIND_IDS = ["meat", "veg", "dairy", "staple", "season", "other"];

  /* ---- AIを呼ぶ共通処理
     ・料理の提案は返事が長いので、待ち時間を一時的に延ばす
     ・レシート読み取りが覚えている「速いモデル」を変えてしまわないよう元に戻す ---- */
  async function ask(prompt, schema, temp, models, timeoutMs) {
    const keepGood = AI.good, keepTimeout = AI.TIMEOUT_MS;
    AI.TIMEOUT_MS = timeoutMs || keepTimeout;
    try {
      const txt = await aiRun([{ text: prompt }], schema, temp, models);
      return JSON.parse(txt);
    } finally {
      AI.good = keepGood;
      AI.TIMEOUT_MS = keepTimeout;
    }
  }

  /* ================= 食材の整理 ================= */
  const CLASSIFY_SCHEMA = { type: "OBJECT", properties: { items: { type: "ARRAY", items: { type: "OBJECT", properties: {
    raw: { type: "STRING" }, name: { type: "STRING" }, food: { type: "BOOLEAN" },
    kind: { type: "STRING", enum: KIND_IDS }, days: { type: "INTEGER" } },
    required: ["raw", "name", "food", "kind", "days"] } } }, required: ["items"] };

  async function classify(raws) {
    if (!raws.length) return [];
    const prompt = `日本のスーパーのレシートに書かれた商品名です。家で料理をする人の「冷蔵庫・食品庫の在庫」として整理してください。
各商品について：
- raw：入力された商品名をそのまま
- name：料理で使う一般的な食材名（短く。例「国産若鶏もも肉 280g」→「鶏もも肉」、「CGC 絹とうふ3P」→「絹豆腐」、「キリン一番搾り」→「ビール」）
- food：料理の材料になる物なら true。お菓子・飲み物・お酒・弁当・惣菜・パンなど“そのまま食べる/飲む物”や、食品以外は false（料理酒・みりんは true）
- kind：meat=肉・魚・加工肉、veg=野菜・きのこ・果物、dairy=卵・乳製品・豆腐・納豆、staple=米・麺・パン、season=調味料・缶詰・乾物、other=その他
- days：買った日から、ふつうの家庭で使い切る（または傷む）までの目安日数。冷蔵保存・量は1パック程度として。生肉・魚は2〜3、もやしは2、葉物は4、卵は14、玉ねぎ・じゃがいもは30、調味料は120 など
商品名：
${raws.map(r => "- " + r).join("\n")}`;
    const j = await ask(prompt, CLASSIFY_SCHEMA, 0, CLASSIFY_MODELS, 30000);
    const set = new Set(raws);
    return (Array.isArray(j.items) ? j.items : [])
      .filter(x => x && set.has(x.raw))
      .map(x => ({ raw: x.raw, name: String(x.name || x.raw).trim().slice(0, 20) || x.raw, food: !!x.food,
        kind: KIND_IDS.includes(x.kind) ? x.kind : "other", days: Math.max(1, Math.min(365, Math.round(+x.days || 5))) }));
  }

  /* ================= 料理の提案 ================= */
  const RECIPE_SCHEMA = { type: "OBJECT", properties: { recipes: { type: "ARRAY", items: { type: "OBJECT", properties: {
    name: { type: "STRING" }, minutes: { type: "INTEGER" }, tool: { type: "STRING" }, point: { type: "STRING" },
    uses: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, amount: { type: "STRING" }, use_all: { type: "BOOLEAN" } }, required: ["name", "amount", "use_all"] } },
    extra: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, amount: { type: "STRING" } }, required: ["name", "amount"] } },
    seasonings: { type: "ARRAY", items: { type: "STRING" } },
    steps: { type: "ARRAY", items: { type: "STRING" } } },
    required: ["name", "minutes", "tool", "point", "uses", "extra", "seasonings", "steps"] } } }, required: ["recipes"] };

  /* opt = { groups:[在庫], must:[必ず使う食材名], people, time, genre, request, tools, noTools, basics, avoid:[避ける料理名] } */
  async function suggest(opt) {
    const line = g => `- ${g.name}（残り：${g.always ? "常備" : Pantry.levelLabel(g.left)}${g.daysLeft != null ? `・${g.daysLeft < 0 ? "目安日数を過ぎている" : g.daysLeft === 0 ? "今日まで" : "あと" + g.daysLeft + "日"}` : ""}）`;
    const timeTxt = { "15": "15分以内", "30": "30分くらい", "60": "時間がかかってもよい（1時間くらいまで）" }[opt.time] || "30分くらい";
    const prompt = `家にある食材で作れる晩ごはんのレシピを3つ考えてください。

【家にある食材（レシートから予想した残り）】
${opt.groups.map(line).join("\n") || "（ほとんどない）"}

【条件】
- 人数：${opt.people}人分
- 調理時間：${timeTxt}
- ジャンル：${opt.genre === "おまかせ" ? "おまかせ（3つが似ないようにバラバラに）" : opt.genre}
- 使える調理器具：${opt.tools.join("、")}${opt.noTools.length ? `（${opt.noTools.join("・")}は無いので使わない）` : ""}
- ${opt.basics ? "塩・こしょう・醤油・砂糖・みりん・酒・味噌・酢・サラダ油・ごま油・片栗粉・小麦粉 は家にある前提で使ってよい" : "調味料も上の在庫にある物だけを使う"}
${opt.must.length ? `- 次の食材は必ず使う：${opt.must.join("、")}` : "- 「今日まで」「あと1日」など期限が近い食材を優先して使い切る"}
${opt.request ? `- リクエスト：${opt.request}` : ""}
${opt.avoid.length ? `- 最近作った・さっき提案した料理は避ける：${opt.avoid.join("、")}` : ""}
- 買い足しはなるべくしない。必要な時だけ extra に最小限

【書き方】
- name：料理名
- minutes：調理時間（分）
- tool：主に使う調理器具（上の使える器具から）
- point：この料理をすすめる理由をひとこと（30文字以内。例「傷みやすい鶏肉ともやしを使い切れる」）
- uses：在庫から使う食材。name は上の在庫の名前とまったく同じ表記にする。amount は分量（例「1/2個」「200g」）。use_all はこの料理で使い切るなら true
- extra：買い足しが必要な食材（無ければ空）
- seasonings：使う調味料（分量つき。例「醤油 大さじ1」）
- steps：作り方。1手順1文で、初心者でも分かるように具体的に（火加減・時間も）。4〜8手順`;
    const j = await ask(prompt, RECIPE_SCHEMA, 0.8, RECIPE_MODELS, 45000);
    return normalize(Array.isArray(j.recipes) ? j.recipes : [], opt.groups);
  }

  /* ---- AIの返事を整える（在庫の名前と照合して「家にある/ない」を決める） ---- */
  function normalize(list, groups) {
    const names = groups.map(g => g.name);
    /* 完全一致 → 片方がもう片方を含む、の順で在庫の名前を探す */
    const match = n => names.find(x => x === n) || names.find(x => x.includes(n) || n.includes(x)) || null;
    return list.slice(0, 5).map(r => {
      const uses = (Array.isArray(r.uses) ? r.uses : []).map(u => ({ name: String(u.name || "").trim(), amount: String(u.amount || ""), use_all: !!u.use_all }))
        .filter(u => u.name).map(u => ({ ...u, pantry: match(u.name) }));
      return {
        name: String(r.name || "料理").trim(), minutes: Math.round(+r.minutes || 0), tool: String(r.tool || ""), point: String(r.point || ""),
        uses: uses.filter(u => u.pantry),
        /* 在庫に無いのに uses に入っていた物は、買い足しに回す */
        extra: [...(Array.isArray(r.extra) ? r.extra : []).map(x => ({ name: String(x.name || ""), amount: String(x.amount || "") })),
          ...uses.filter(u => !u.pantry).map(u => ({ name: u.name, amount: u.amount }))].filter(x => x.name),
        seasonings: (Array.isArray(r.seasonings) ? r.seasonings : []).map(String).filter(Boolean),
        steps: (Array.isArray(r.steps) ? r.steps : []).map(String).filter(Boolean),
      };
    });
  }

  /* ================= 内蔵レシピ（AIが使えない時の保険） =================
     need：在庫の名前にこの言葉が入っていれば使える（最初の1つは必須）
     any ：true なら主役は無くてよく、need のどれか2つがあれば作れる（味噌汁など） */
  const LOCAL = [
    { name: "鶏肉ともやしのにんにく醤油炒め", minutes: 15, tool: "ガスコンロ", need: ["鶏", "もやし", "ねぎ"], seasonings: ["醤油 大さじ1.5", "酒 大さじ1", "にんにく 少々", "ごま油 大さじ1"],
      steps: ["鶏肉をひと口大に切り、酒をもみ込む", "フライパンにごま油を中火で熱し、鶏肉を皮目から5分焼く", "裏返して火が通ったら、もやし（あればねぎ）を入れて強火で1分炒める", "醤油とにんにくを回し入れ、全体にからめて完成"] },
    { name: "豚こまと野菜の生姜焼き", minutes: 15, tool: "ガスコンロ", need: ["豚", "玉ねぎ", "キャベツ"], seasonings: ["醤油 大さじ2", "みりん 大さじ2", "酒 大さじ1", "生姜 小さじ1"],
      steps: ["玉ねぎは薄切り、キャベツは千切りにする", "調味料を混ぜてタレを作る", "フライパンに油を中火で熱し、豚肉と玉ねぎを炒める", "肉の色が変わったらタレを入れて煮からめる", "キャベツを添えて盛り付ける"] },
    { name: "親子丼", minutes: 15, tool: "ガスコンロ", need: ["鶏", "卵", "玉ねぎ"], seasonings: ["醤油 大さじ2", "みりん 大さじ2", "砂糖 小さじ2", "水 100ml"],
      steps: ["鶏肉はひと口大、玉ねぎは薄切りにする", "小さめのフライパンに調味料と水を入れて中火で煮立てる", "鶏肉と玉ねぎを入れ、ふたをして5分煮る", "溶き卵を回し入れ、半熟になったら火を止める", "ごはんにのせて完成"] },
    { name: "鮭のグリル焼き", minutes: 15, tool: "魚焼きグリル", need: ["鮭", "サーモン"], seasonings: ["塩 少々", "レモン（あれば）"],
      steps: ["鮭の水けをキッチンペーパーでふき、軽く塩をふって10分置く", "魚焼きグリルを1分予熱する", "中火で片面5〜6分、裏返して3〜4分焼く", "焼き色がついたら完成。お好みでレモンを添える"] },
    { name: "さばの塩焼き", minutes: 15, tool: "魚焼きグリル", need: ["さば", "サバ", "鯖"], seasonings: ["塩 少々"],
      steps: ["さばの皮に浅く切り込みを入れ、塩をふって10分置く", "出てきた水けをふく", "グリルで皮目から中火で6分、裏返して4分焼く"] },
    { name: "エアフライヤーで鶏の唐揚げ", minutes: 30, tool: "エアフライヤー", need: ["鶏"], seasonings: ["醤油 大さじ1.5", "酒 大さじ1", "にんにく・生姜 少々", "片栗粉 大さじ3"],
      steps: ["鶏肉をひと口大に切り、醤油・酒・にんにく・生姜をもみ込んで15分置く", "汁けを軽く切り、片栗粉をまぶす", "エアフライヤーのかごに重ならないように並べる", "200℃で12分、途中で1回裏返す", "表面がカリッとしたら完成"] },
    { name: "エアフライヤーで野菜のグリル", minutes: 20, tool: "エアフライヤー", any: true, need: ["じゃがいも", "かぼちゃ", "なす", "ピーマン", "パプリカ"], seasonings: ["オリーブ油 または サラダ油 大さじ1", "塩・こしょう 少々"],
      steps: ["野菜を1.5cmくらいの大きさに切る", "油と塩・こしょうをからめる", "エアフライヤーで180℃・12〜15分焼く（途中で1回混ぜる）"] },
    { name: "麻婆豆腐", minutes: 20, tool: "ガスコンロ", need: ["豆腐", "ひき肉", "ねぎ"], seasonings: ["味噌 大さじ1", "醤油 大さじ1", "砂糖 小さじ1", "片栗粉 小さじ2＋水 大さじ2", "ごま油 大さじ1"],
      steps: ["豆腐を2cm角に切る", "フライパンにごま油を熱し、ひき肉を色が変わるまで炒める", "水150mlと味噌・醤油・砂糖を入れて煮立てる", "豆腐を入れて3分煮る", "水溶き片栗粉でとろみをつけ、あればねぎを散らす"] },
    { name: "具だくさん味噌汁", minutes: 15, tool: "ガスコンロ", any: true, need: ["豆腐", "大根", "人参", "ねぎ", "キャベツ", "油揚", "わかめ", "しめじ"], seasonings: ["味噌 大さじ2〜3", "だし 小さじ1"],
      steps: ["残っている野菜を食べやすい大きさに切る", "鍋に水600mlとだしを入れ、かたい野菜から中火で煮る", "やわらかくなったら豆腐や葉物を入れる", "火を弱めて味噌を溶き入れ、沸騰直前で火を止める"] },
    { name: "キャベツと卵の炒めもの", minutes: 10, tool: "ガスコンロ", need: ["キャベツ", "卵"], seasonings: ["塩・こしょう 少々", "醤油 小さじ1", "サラダ油 大さじ1"],
      steps: ["キャベツをざく切りにする", "フライパンに油を熱し、溶き卵を半熟に炒めて取り出す", "同じフライパンでキャベツを強火で2分炒める", "卵を戻し、塩・こしょう・醤油で味を整える"] },
    { name: "ナポリタン", minutes: 20, tool: "ガスコンロ", need: ["パスタ", "ウインナー", "ソーセージ", "玉ねぎ", "ピーマン", "ベーコン"], seasonings: ["ケチャップ 大さじ5", "バター 10g", "塩 少々"],
      steps: ["パスタを袋の表示どおりにゆでる", "ウインナーは斜め切り、玉ねぎ・ピーマンは薄切りにする", "フライパンにバターを溶かし、具を炒める", "ケチャップを入れて1分炒め、ゆでたパスタを加えてからめる"] },
    { name: "焼きうどん", minutes: 15, tool: "ガスコンロ", need: ["うどん", "豚", "キャベツ", "もやし", "人参"], seasonings: ["醤油 大さじ1.5", "みりん 大さじ1", "かつお節（あれば）"],
      steps: ["うどんは電子レンジで3分温めてほぐす", "豚肉と野菜を食べやすく切る", "フライパンで豚肉を炒め、野菜を加えて炒める", "うどんを入れ、醤油・みりんで味をつける", "あればかつお節をのせて完成"] },
    { name: "卵チャーハン", minutes: 10, tool: "ガスコンロ", need: ["米", "ごはん", "卵", "ねぎ", "ハム", "ベーコン"], seasonings: ["塩・こしょう 少々", "醤油 小さじ1", "ごま油 大さじ1"],
      steps: ["ねぎ・ハムなどを細かく切る", "フライパンに油を強火で熱し、溶き卵を入れてすぐにごはんを加える", "ほぐしながら2分炒め、具を入れる", "塩・こしょうをして、最後に醤油を鍋肌から回し入れる"] },
    { name: "肉じゃが", minutes: 40, tool: "ガスコンロ", need: ["じゃがいも", "豚", "牛", "玉ねぎ", "人参"], seasonings: ["醤油 大さじ3", "砂糖 大さじ2", "みりん 大さじ2", "酒 大さじ2", "水 300ml"],
      steps: ["じゃがいも・人参・玉ねぎを大きめに切る", "鍋に油を熱し、肉を炒める", "野菜を入れて油が回るまで炒める", "水と調味料を入れ、落としぶたをして弱めの中火で20分煮る", "じゃがいもがやわらかくなったら完成"] },
  ];

  /* 在庫から、作れる内蔵レシピを最大3つ選ぶ */
  function suggestLocal(opt) {
    const names = opt.groups.map(g => g.name);
    const has = k => names.find(n => n.includes(k));
    const urgentNames = opt.groups.filter(g => g.urgent).map(g => g.name);
    const scored = LOCAL.map(r => {
      const hits = r.need.map(has).filter(Boolean);
      if (r.any ? hits.length < 2 : !has(r.need[0])) return null;   // 主役（anyなら2つ以上）が無ければ候補外
      let score = hits.length * 2 + hits.filter(h => urgentNames.includes(h)).length * 3 + hits.filter(h => opt.must.includes(h)).length * 5;
      if (opt.avoid.includes(r.name)) score -= 6;
      if (opt.time === "15" && r.minutes > 20) score -= 3;
      if (!opt.tools.includes(r.tool)) score -= 10;                                    // 器具が無い物は出さない
      return { r, hits, score };
    }).filter(x => x && x.score > 0).sort((a, b) => b.score - a.score).slice(0, 3);
    return scored.map(({ r, hits }) => ({
      name: r.name, minutes: r.minutes, tool: r.tool, point: hits.length ? `${[...new Set(hits)].slice(0, 2).join("と")}を使えます` : "",
      uses: [...new Set(hits)].map(n => ({ name: n, pantry: n, amount: "適量", use_all: false })),
      extra: [], seasonings: r.seasonings, steps: r.steps,
    }));
  }

  return { classify, suggest, suggestLocal };
})();
