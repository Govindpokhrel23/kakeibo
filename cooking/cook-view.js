/* =====================================================================
   cooking/cook-view.js — 「料理」タブの画面
   ---------------------------------------------------------------------
   上のボタンで2つの画面を切り替える
   ・料理を提案：使いたい食材を選ぶ → 条件（人数・時間・ジャンル）→ AIが3品提案
                 → レシピを開く →「作った！」で使った食材が減る
   ・残りの食材：レシートから予想した在庫の一覧。タップで残り量・日数を直せる
   index.html の共通部品（hdr, view, segHTML, openSheet, closeSheet, sheet, toast, esc, md, AI, aiErrMsg）を使う。
   index.html の render() から renderCook() が呼ばれる。
   ===================================================================== */
"use strict";

/* ---- この画面だけの状態（保存しない） ---- */
const CV = {
  mode: "menu",          // "menu"＝料理を提案 / "pantry"＝残りの食材
  must: new Set(),       // 「必ず使う」に選んだ食材名
  busy: false,           // AIが考え中
  classifying: false,    // AIが食材を整理中
  lastClassifyTry: 0,    // 食材の整理を最後に試した時刻（失敗した時に連打しない）
  error: "",             // 提案に失敗した時のメッセージ
};

/* ================= 入口 ================= */
function renderCook() {
  hdr.innerHTML = segHTML([["menu", "料理を提案"], ["pantry", "残りの食材"]], CV.mode, "cv");
  hdr.querySelectorAll("[data-cv]").forEach(b => b.onclick = () => { CV.mode = b.dataset.cv; renderCook(); scrollTo(0, 0); });
  if (CV.mode === "pantry") renderPantry(); else renderMenu();
  autoClassify();
}

/* ---- 新しい品目があれば、AIで食材名・日数を整理する（裏で1回だけ） ---- */
async function autoClassify() {
  if (!AI.on || CV.classifying || Date.now() - CV.lastClassifyTry < 10 * 60e3) return;
  const raws = Pantry.unknownRaws().slice(0, 80);
  if (!raws.length) return;
  CV.classifying = true; CV.lastClassifyTry = Date.now();
  if (S.tab === "cook") renderCookStatus();
  try {
    Pantry.saveInfos(await RecipeAI.classify(raws));
  } catch (e) { /* 失敗しても内蔵ルールの推測で動く */ }
  CV.classifying = false;
  if (S.tab === "cook" && bg.hidden) renderCook();   // シートを開いている時は描き直さない
}
function renderCookStatus() {
  const el = view.querySelector("#ckStatus");
  if (el) el.innerHTML = cookStatusHTML();
}
function cookStatusHTML() {
  return CV.classifying ? `<span class="pulse"></span>AIが新しく買った食材を整理しています…` : "";
}

/* ================= 料理を提案 ================= */
function renderMenu() {
  const st = CookStore.get(), gs = Pantry.groups();
  /* 「必ず使う」に選んだ物のうち、在庫から消えた物は外す */
  for (const n of [...CV.must]) if (!gs.some(g => g.name === n)) CV.must.delete(n);
  const urgent = gs.filter(g => g.urgent && !g.always);
  const chips = gs.filter(g => !g.always || CV.must.has(g.name));   // 常備品（調味料など）は選択肢から省いてスッキリ
  const last = st.last;

  view.innerHTML = `
    <div class="ck-status" id="ckStatus">${cookStatusHTML()}</div>

    <!-- 冷蔵庫の中（予想）のまとめ。タップで「残りの食材」へ -->
    <button class="ck-fridge" id="ckToPantry">
      <span class="ck-fridge-ic">🧊</span>
      <span class="ck-fridge-t"><b>冷蔵庫の中（予想）${gs.length}品</b>
        <small>${urgent.length ? `早めに使いたい：${urgent.slice(0, 3).map(g => esc(g.name)).join("、")}${urgent.length > 3 ? " ほか" : ""}` : gs.length ? "期限が近い食材はありません" : "レシートをスキャンすると自動で入ります"}</small></span>
      <span class="chev">›</span>
    </button>

    <!-- 使いたい食材を選ぶ -->
    <div class="ck-label">使いたい食材<small>${CV.must.size ? `${CV.must.size}個 選択中` : "選ばなければ、期限が近い物から使います"}</small></div>
    <div class="ck-chips" id="ckMust">
      ${chips.length ? chips.map(g => `<button class="ck-chip${CV.must.has(g.name) ? " on" : ""}${g.urgent ? " urgent" : ""}" data-must="${esc(g.name)}">${g.urgent ? "⏰" : FoodRules.kindOf(g.kind).icon} ${esc(g.name)}</button>`).join("")
        : `<div class="ck-empty-s">まだ食材がありません。<button class="ck-link" id="ckAddFirst">＋ 家にある食材を追加</button></div>`}
    </div>
    ${CV.must.size ? `<button class="ck-link ck-clear" id="ckMustClear">選択をすべて外す</button>` : ""}

    <!-- 条件 -->
    <div class="ck-label">条件</div>
    <div class="ck-card">
      <div class="ck-opt"><span>人数</span>${miniSeg(CookStore.PEOPLE, st.people, "pp")}</div>
      <div class="ck-opt"><span>時間</span>${miniSeg(CookStore.TIMES, st.time, "tm")}</div>
      <div class="ck-opt col"><span>ジャンル</span><div class="ck-genres">${CookStore.GENRES.map(g => `<button class="ck-g${g === st.genre ? " on" : ""}" data-gn="${esc(g)}">${esc(g)}</button>`).join("")}</div></div>
      <div class="ck-opt col"><span>リクエスト（なくてOK）</span><input id="ckReq" placeholder="例：辛いもの、さっぱり、お弁当用" value="${esc(st.request)}" maxlength="60"></div>
      <button class="ck-tools" id="ckTools"><span>🍳 ${esc(CookStore.toolNames(st).join("・"))}</span><span class="chev">›</span></button>
    </div>

    <button class="save ck-go" id="ckGo" ${CV.busy ? "disabled" : ""}>${CV.busy ? "考え中…" : AI.on ? "✨ AIに料理を考えてもらう" : "🔍 作れる料理を探す"}</button>
    ${AI.on ? "" : `<div class="ck-hint">設定 →「AI読み取り」でAPIキーを入れると、AIが在庫に合わせて考えます（今は内蔵レシピから探します）</div>`}

    <!-- 結果 -->
    <div id="ckResult">${CV.busy ? busyHTML() : CV.error ? `<div class="ck-err">${esc(CV.error)}</div>` : ""}${!CV.busy && last && last.recipes.length ? resultHTML(last) : ""}</div>

    ${historyHTML(st)}`;

  bindMenu(st);
}

/* 小さい切り替えボタン（人数・時間） */
function miniSeg(opts, cur, attr) {
  return `<div class="ck-mseg">${opts.map(([v, l]) => `<button data-${attr}="${v}" class="${v === cur ? "on" : ""}">${l}</button>`).join("")}</div>`;
}
function busyHTML() {
  return `<div class="ck-busy"><span class="pulse"></span>冷蔵庫の中を見ながら考えています…<small>10〜30秒くらいかかります</small></div>`;
}

/* 提案された料理のカード一覧 */
function resultHTML(last) {
  const t = new Date(last.at);
  return `<div class="ck-label">おすすめ<small>${t.getMonth() + 1}/${t.getDate()} ${String(t.getHours()).padStart(2, "0")}:${String(t.getMinutes()).padStart(2, "0")}${last.by === "local" ? "・内蔵レシピ" : "・AI"}</small></div>
    ${last.recipes.map((r, i) => `<button class="ck-rc" data-rc="${i}">
      <div class="ck-rc-top"><b>${esc(r.name)}</b><span class="ck-rc-meta">${r.minutes ? `⏱${r.minutes}分` : ""}${r.tool ? ` ・${esc(r.tool)}` : ""}</span></div>
      ${r.point ? `<div class="ck-rc-pt">${esc(r.point)}</div>` : ""}
      <div class="ck-rc-ing">${r.uses.map(u => `<span class="ck-tag have">${esc(u.pantry)}</span>`).join("")}${r.extra.map(x => `<span class="ck-tag buy">＋${esc(x.name)}</span>`).join("")}</div>
    </button>`).join("")}
    <button class="ck-again" id="ckAgain">↻ 別の料理を考える</button>`;
}

/* 最近作った料理 */
function historyHTML(st) {
  if (!st.hist.length) return "";
  return `<div class="ck-label">最近作った料理</div>
    <div class="ck-hist">${st.hist.slice(0, 5).map(h => `<div><span>${esc(h.name)}</span><small>${md(h.date)}</small></div>`).join("")}</div>`;
}

function bindMenu(st) {
  const q = s => view.querySelector(s);
  q("#ckToPantry").onclick = () => { CV.mode = "pantry"; renderCook(); scrollTo(0, 0); };
  if (q("#ckAddFirst")) q("#ckAddFirst").onclick = openAddFood;
  /* 食材のチップ：タップで「必ず使う」を切り替え */
  view.querySelectorAll("[data-must]").forEach(b => b.onclick = () => {
    const n = b.dataset.must;
    CV.must.has(n) ? CV.must.delete(n) : CV.must.add(n);
    b.classList.toggle("on");
    const lb = b.closest(".ck-chips").previousElementSibling.querySelector("small");
    if (lb) lb.textContent = CV.must.size ? `${CV.must.size}個 選択中` : "選ばなければ、期限が近い物から使います";
  });
  if (q("#ckMustClear")) q("#ckMustClear").onclick = () => { CV.must.clear(); renderMenu(); };
  /* 条件：押した瞬間に保存（次に開いた時も同じ） */
  view.querySelectorAll("[data-pp]").forEach(b => b.onclick = () => { CookStore.set({ people: b.dataset.pp }); renderMenuKeepScroll(); });
  view.querySelectorAll("[data-tm]").forEach(b => b.onclick = () => { CookStore.set({ time: b.dataset.tm }); renderMenuKeepScroll(); });
  view.querySelectorAll("[data-gn]").forEach(b => b.onclick = () => { CookStore.set({ genre: b.dataset.gn }); renderMenuKeepScroll(); });
  q("#ckReq").onchange = e => CookStore.set({ request: e.target.value.trim() });
  q("#ckTools").onclick = openTools;
  q("#ckGo").onclick = () => runSuggest(false);
  if (q("#ckAgain")) q("#ckAgain").onclick = () => runSuggest(true);
  view.querySelectorAll("[data-rc]").forEach(b => b.onclick = () => openRecipe(CookStore.get().last.recipes[+b.dataset.rc]));
}
/* 条件を変えた時は、スクロール位置を保ったまま描き直す */
function renderMenuKeepScroll() { const y = scrollY; renderMenu(); scrollTo(0, y); }

/* ---- 料理を提案してもらう
     again=true の時は、さっき出た料理を避けて別の案を出す ---- */
async function runSuggest(again) {
  const req = view.querySelector("#ckReq");
  if (req) CookStore.set({ request: req.value.trim() });
  const st = CookStore.get(), groups = Pantry.groups();
  const opt = {
    groups, must: [...CV.must], people: st.people, time: st.time, genre: st.genre, request: st.request,
    tools: CookStore.toolNames(st), noTools: CookStore.noToolNames(st), basics: st.basics,
    avoid: [...new Set([...st.hist.slice(0, 7).map(h => h.name), ...(again && st.last ? st.last.recipes.map(r => r.name) : [])])],
  };
  CV.busy = true; CV.error = "";
  renderMenu();
  const res = view.querySelector("#ckResult");
  if (res) res.scrollIntoView({ behavior: "smooth", block: "center" });
  let recipes = [], by = "ai";
  if (AI.on) {
    try { recipes = await RecipeAI.suggest(opt); }
    catch (e) { CV.error = (e && e.code ? aiErrMsg(e.code, e.status).replace(/もう一度かざしてください/, "もう一度押してください") : "AIで考えられませんでした") + "。内蔵レシピから探しました"; }
  }
  if (!recipes.length) { recipes = RecipeAI.suggestLocal(opt); by = "local"; }
  if (!recipes.length) CV.error = "今の食材で作れる内蔵レシピが見つかりませんでした。「残りの食材」に家にある物を追加してみてください";
  CV.busy = false;
  if (recipes.length) CookStore.set({ last: { at: Date.now(), recipes, by } });
  if (S.tab === "cook" && CV.mode === "menu") {
    renderMenu();
    const r = view.querySelector("#ckResult");
    if (r) r.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

/* ---- 使える調理器具のシート ---- */
function openTools() {
  const st = CookStore.get();
  openSheet(`<div class="sh"><button data-close>閉じる</button><b>キッチン</b><span style="width:52px"></span></div>
    <div class="ck-label" style="margin-top:14px">使える調理器具</div>
    <div class="setgroup">${CookStore.TOOLS.map(t => `<label class="row"><span>${esc(t.label)}</span><input type="checkbox" class="ck-sw" data-tool="${t.id}" ${st.tools[t.id] ? "checked" : ""}></label>`).join("")}</div>
    <div class="ck-label">調味料</div>
    <div class="setgroup"><label class="row"><span>基本の調味料は家にある<small class="ck-row-sub">塩・醤油・砂糖・油・みりんなど</small></span><input type="checkbox" class="ck-sw" id="ckBasics" ${st.basics ? "checked" : ""}></label></div>
    <div class="btnrow"><button class="btn-p" id="ckToolSave">保存</button></div>`);
  sheet.querySelector("#ckToolSave").onclick = () => {
    const tools = {};
    sheet.querySelectorAll("[data-tool]").forEach(c => tools[c.dataset.tool] = c.checked);
    if (!Object.values(tools).some(Boolean)) { toast("1つは選んでください"); return; }
    CookStore.set({ tools, basics: sheet.querySelector("#ckBasics").checked });
    closeSheet(); renderMenuKeepScroll();
  };
}

/* ---- レシピの詳細シート ---- */
function openRecipe(r) {
  if (!r) return;
  openSheet(`<div class="sh"><button data-close>閉じる</button><b>レシピ</b><span style="width:52px"></span></div>
    <div class="ck-rd">
      <h2>${esc(r.name)}</h2>
      <div class="ck-rc-meta">${r.minutes ? `⏱ ${r.minutes}分` : ""}${r.tool ? `　🍳 ${esc(r.tool)}` : ""}　👥 ${esc(CookStore.get().people)}人分</div>
      ${r.point ? `<div class="ck-rc-pt">${esc(r.point)}</div>` : ""}
      <div class="ck-sec">材料</div>
      <div class="ck-ing">
        ${r.uses.map(u => `<div><span><span class="ck-tag have">家にある</span>${esc(u.pantry)}</span><small>${esc(u.amount)}</small></div>`).join("")}
        ${r.extra.map(x => `<div><span><span class="ck-tag buy">買い足し</span>${esc(x.name)}</span><small>${esc(x.amount)}</small></div>`).join("")}
      </div>
      ${r.seasonings.length ? `<div class="ck-sec">調味料</div><div class="ck-ing">${r.seasonings.map(s => `<div><span>${esc(s)}</span></div>`).join("")}</div>` : ""}
      <div class="ck-sec">作り方</div>
      <ol class="ck-steps">${r.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
    </div>
    <div class="btnrow"><button class="btn-p" id="ckMade">🍽 作った！（食材を減らす）</button></div>`);
  sheet.querySelector("#ckMade").onclick = () => openMade(r);
}

/* ---- 「作った！」：使った食材を使い切ったか／残ったかを選ぶ ---- */
function openMade(r) {
  const uses = r.uses.filter(u => u.pantry);
  const choice = {};
  uses.forEach(u => choice[u.pantry] = u.use_all ? "all" : "some");
  const draw = () => {
    openSheet(`<div class="sh"><button id="ckBack">戻る</button><b>使った食材</b><span style="width:52px"></span></div>
      <div class="note">「${esc(r.name)}」で使った食材を更新します。違うところだけ変えてください。</div>
      <div class="setgroup">${uses.length ? uses.map(u => `<div class="row ck-urow"><span>${esc(u.pantry)}</span>
        <div class="ck-mseg">${[["all", "使い切った"], ["some", "残った"], ["none", "使わなかった"]].map(([v, l]) => `<button data-u="${esc(u.pantry)}" data-v="${v}" class="${choice[u.pantry] === v ? "on" : ""}">${l}</button>`).join("")}</div></div>`).join("")
        : `<div class="note">在庫から使った食材はありません。</div>`}</div>
      <div class="btnrow"><button class="btn-p" id="ckMadeSave">完了</button></div>`);
    sheet.querySelector("#ckBack").onclick = () => openRecipe(r);
    sheet.querySelectorAll("[data-u]").forEach(b => b.onclick = () => { choice[b.dataset.u] = b.dataset.v; draw(); });
    sheet.querySelector("#ckMadeSave").onclick = () => {
      for (const [name, v] of Object.entries(choice)) if (v !== "none") Pantry.consume(name, v === "all");
      CookStore.addHist(r.name);
      closeSheet(); toast("おいしくできたかな？ 食材を更新しました"); renderCook();
    };
  };
  draw();
}

/* ================= 残りの食材 ================= */
function renderPantry() {
  const gs = Pantry.groups();
  const byKind = FoodRules.KINDS.map(k => ({ k, list: gs.filter(g => g.kind === k.id) })).filter(x => x.list.length);
  view.innerHTML = `
    <div class="ck-status" id="ckStatus">${cookStatusHTML()}</div>
    <div class="ck-note">レシートの「食費」から自動で作った<b>予想</b>です。買ってからの日数で少しずつ減ります。違う時はタップして直してね。</div>
    <button class="addline ck-add" id="ckAdd">＋ 家にある食材を追加（米・調味料など）</button>
    ${gs.length ? byKind.map(({ k, list }) => `
      <div class="ck-label">${k.icon} ${esc(k.label)}<small>${list.length}</small></div>
      <div class="list ck-plist">${list.map(pantryRowHTML).join("")}</div>`).join("")
      : `<div class="empty">まだ食材がありません。<br>「入力」からレシートをスキャンすると、<br>買った食材がここに自動で入ります。</div>`}
    ${gs.length ? `<button class="ck-link ck-mid" id="ckToMenu">この食材で料理を考える ›</button>` : ""}`;
  view.querySelector("#ckAdd").onclick = openAddFood;
  if (view.querySelector("#ckToMenu")) view.querySelector("#ckToMenu").onclick = () => { CV.mode = "menu"; renderCook(); scrollTo(0, 0); };
  view.querySelectorAll("[data-pg]").forEach(b => b.onclick = () => openFood(gs.find(g => g.name === b.dataset.pg)));
}

/* 在庫1行：名前・買った日・あと何日・残り量のバー */
function pantryRowHTML(g) {
  const pct = Math.round(g.left * 100);
  const col = g.expired ? "#C9B9B7" : g.urgent ? "#E0795F" : g.left > 0.6 ? "#8CC394" : g.left > 0.3 ? "#F2B659" : "#E8A0A0";
  const when = g.always ? "常備" : g.expired ? "期限が過ぎたかも" : g.daysLeft === 0 ? "今日中に" : g.daysLeft === 1 ? "明日まで" : `あと${g.daysLeft}日`;
  return `<button class="item ck-prow" data-pg="${esc(g.name)}">
    <span class="t">${esc(g.name)}${g.count > 1 ? `<small> ×${g.count}</small>` : ""}
      <span class="ck-sub">${g.always ? "" : md(g.bought) + "に購入・"}<span class="${g.urgent || g.expired ? "ck-warn" : ""}">${when}</span></span></span>
    <span class="ck-lv"><span>${g.always ? "常備" : Pantry.levelLabel(g.left)}</span><i><b style="width:${pct}%;background:${col}"></b></i></span>
  </button>`;
}

/* ---- 食材1つの編集シート ---- */
function openFood(g) {
  if (!g) return;
  const DAYS = [1, 2, 3, 4, 5, 7, 10, 14, 21, 30, 60, 120, 180];
  const curDays = g.lots[0].days;
  const isManual = g.lots.some(l => l.source === "manual");
  openSheet(`<div class="sh"><button data-close>閉じる</button><b>${esc(g.name)}</b><span style="width:52px"></span></div>
    <div class="ck-label" style="margin-top:14px">残り量</div>
    <div class="ck-levels">${Pantry.LEVELS.map(l => `<button data-lv="${l.v}" class="${!g.always && Pantry.levelLabel(g.left) === l.label ? "on" : ""}">${l.label}</button>`).join("")}</div>
    <div class="ck-label">くわしく</div>
    <div class="setgroup">
      <label class="row"><span>名前</span><input id="fName" value="${esc(g.name)}" maxlength="20"></label>
      <label class="row"><span>種類</span><select id="fKind">${FoodRules.KINDS.map(k => `<option value="${k.id}" ${k.id === g.kind ? "selected" : ""}>${k.icon} ${esc(k.label)}</option>`).join("")}</select></label>
      <label class="row"><span>使い切る目安</span><select id="fDays">${[...new Set([...DAYS, curDays])].sort((a, b) => a - b).map(d => `<option value="${d}" ${d === curDays ? "selected" : ""}>${d}日</option>`).join("")}</select></label>
      ${isManual ? `<label class="row"><span>常備品（減らさない）</span><input type="checkbox" class="ck-sw" id="fAlways" ${g.always ? "checked" : ""}></label>` : ""}
    </div>
    <div class="hint" style="padding-top:8px">${isManual ? "手で追加した食材です。" : `${md(g.bought)}のレシートから。名前・種類・日数を直すと、次に同じ物を買った時も同じになります。`}</div>
    <div class="btnrow"><button class="btn-p" id="fSave">保存</button></div>
    <div class="btnrow" style="padding-top:10px">${isManual ? "" : `<button class="btn-g" id="fNotFood">食材じゃない</button>`}<button class="btn-d" id="fDel">在庫から消す</button></div>`);
  const q = s => sheet.querySelector(s);
  let lv = null;
  sheet.querySelectorAll("[data-lv]").forEach(b => b.onclick = () => {
    lv = +b.dataset.lv;
    sheet.querySelectorAll("[data-lv]").forEach(x => x.classList.toggle("on", x === b));
  });
  q("#fSave").onclick = () => {
    const name = q("#fName").value.trim() || g.name;
    const patch = { name, kind: q("#fKind").value, days: +q("#fDays").value };
    if (q("#fAlways")) patch.always = q("#fAlways").checked;
    /* 何も変わっていない項目は保存しない（AIの判断を残すため） */
    if (name !== g.name || patch.kind !== g.kind || patch.days !== curDays || (q("#fAlways") && patch.always !== g.always)) Pantry.editGroup(g.name, patch);
    if (lv !== null) Pantry.setLeft(name, lv);
    else if (patch.days !== curDays && !g.always) Pantry.setLeft(name, g.left);   // 日数を直した時は今の残り量から再スタート
    closeSheet(); toast(lv === 0 ? "在庫から外しました" : "保存しました"); renderCook();
  };
  q("#fDel").onclick = () => { Pantry.remove(g.name); closeSheet(); toast("在庫から消しました"); renderCook(); };
  if (q("#fNotFood")) q("#fNotFood").onclick = () => { Pantry.markNotFood(g.name); closeSheet(); toast("次からこの品目は在庫に入れません"); renderCook(); };
}

/* ---- 食材を手で追加するシート ---- */
function openAddFood() {
  const QUICK = ["米", "卵", "玉ねぎ", "じゃがいも", "人参", "醤油", "味噌", "サラダ油", "パスタ", "冷凍うどん"];
  openSheet(`<div class="sh"><button data-close>閉じる</button><b>食材を追加</b><span style="width:52px"></span></div>
    <div class="group"><label class="row"><input id="aName" class="left" placeholder="食材の名前（例：鶏むね肉）" maxlength="20"></label></div>
    <div class="ck-chips" style="padding-top:12px">${QUICK.map(n => `<button class="ck-chip" data-qk="${esc(n)}">${esc(n)}</button>`).join("")}</div>
    <div class="setgroup" style="margin-top:12px"><label class="row"><span>常備品（減らさない）<small class="ck-row-sub">米・調味料など、いつもある物</small></span><input type="checkbox" class="ck-sw" id="aAlways"></label></div>
    <div class="hint" style="padding-top:8px">種類と日数は自動で決めます。あとから直せます。</div>
    <div class="btnrow"><button class="btn-p" id="aSave">追加</button></div>`);
  const name = sheet.querySelector("#aName"), always = sheet.querySelector("#aAlways");
  /* よく使う物はワンタップで入力。調味料・米は自動で「常備」にチェック */
  sheet.querySelectorAll("[data-qk]").forEach(b => b.onclick = () => {
    name.value = b.dataset.qk;
    const f = FoodRules.classify(b.dataset.qk);
    always.checked = f.kind === "season" || f.days >= 60;
  });
  sheet.querySelector("#aSave").onclick = () => {
    const n = name.value.trim();
    if (!n) { name.focus(); return; }
    Pantry.addManual(n, { always: always.checked });
    closeSheet(); toast(`「${n}」を追加しました`); renderCook();
  };
  setTimeout(() => name.focus(), 300);
}
