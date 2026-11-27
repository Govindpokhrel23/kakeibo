/* =====================================================================
   cooking/pantry.js — 「家に残っている食材」を予想して管理する
   ---------------------------------------------------------------------
   考え方
   ・スキャンしたレシートの「食費」の品目が、自動で在庫に入る（手作業なし）
   ・買ってからの日数で、少しずつ減っていくと予想する（1日で使い切らない前提）
   ・「作った！」を押すと、使った食材が減る／なくなる
   ・違っていたら、食材をタップして残り量・日数を直せる（直した値が優先）
   ・家にある物（米・調味料など）は手で追加でき、「常備」にすると減らない

   保存場所（このiPhoneの localStorage だけ。外には送らない）
   ・kb_food_info    … 品目名ごとの判断（種類・日数・表示名）。AIや自分の修正を覚えておく
   ・kb_pantry_state … 食材ごとの「残り量」の上書き {id:{left,at}}
   ・kb_pantry_manual… 手で追加した食材の一覧
   グローバル変数 Pantry を作る。FoodRules の後に読み込むこと。
   ===================================================================== */
"use strict";

const Pantry = (() => {
  const K_INFO = "kb_food_info", K_STATE = "kb_pantry_state", K_MANUAL = "kb_pantry_manual";
  const LOOKBACK_DAYS = 120;   // これより古いレシートは在庫として見ない
  const EXPIRED_KEEP = 3;      // 目安日数を過ぎても、この日数は「期限切れかも」として見せる

  /* ---- localStorage の読み書き（失敗してもアプリは止めない） ---- */
  const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };

  /* ---- 日付の計算（"YYYY-MM-DD" 同士の差を日数で） ---- */
  const dnum = s => Math.round(new Date(s + "T00:00").getTime() / 864e5);
  const todayStr = () => { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

  /* ---- 残り量の段階（画面の表示とボタンに使う） ---- */
  const LEVELS = [
    { v: 1, label: "たっぷり" },
    { v: 0.5, label: "半分くらい" },
    { v: 0.2, label: "少し" },
    { v: 0, label: "もうない" },
  ];
  const levelLabel = left => left > 0.6 ? "たっぷり" : left > 0.3 ? "半分くらい" : "少し";

  /* ================= 品目名ごとの判断 ================= */
  /* 保存済み（AI・自分の修正）があればそれ、なければルールで推測 */
  function info(raw) {
    const c = load(K_INFO, {})[raw];
    return c || FoodRules.classify(raw);
  }
  /* AIの判断をまとめて保存（自分で直した物は上書きしない） */
  function saveInfos(list) {
    const all = load(K_INFO, {});
    for (const x of list) {
      if (!x || !x.raw) continue;
      if (all[x.raw] && all[x.raw].by === "user") continue;
      all[x.raw] = { name: x.name, food: x.food, kind: x.kind, days: x.days, by: "ai" };
    }
    save(K_INFO, all);
  }
  /* 自分で直した判断を保存（次に同じ品目を買った時にも使われる） */
  function setUserInfo(raw, patch) {
    const all = load(K_INFO, {});
    all[raw] = { ...info(raw), ...patch, by: "user" };
    save(K_INFO, all);
  }
  /* まだAIに聞いていない品目名（ルールで推測しただけの物） */
  function unknownRaws() {
    const all = load(K_INFO, {}), set = new Set();
    for (const l of scanLots(true)) if (!all[l.raw]) set.add(l.raw);
    return [...set];
  }

  /* ================= 在庫の元になる「ロット」を作る =================
     ロット＝1回の買い物の1品目。同じ物を2回買えば2ロット */
  function scanLots(includeNonFood) {
    const from = dnum(todayStr()) - LOOKBACK_DAYS, out = [];
    for (const e of (typeof entries !== "undefined" ? entries : [])) {
      if ((e.type || "expense") !== "expense" || !e.date || dnum(e.date) < from) continue;
      (e.items || []).forEach((it, i) => {
        const cat = it.category || e.category;
        if (cat !== "食費" || !(it.price > 0) || !it.name) return;   // 食費以外・値引き行は除く
        const f = info(it.name);
        if (!f.food && !includeNonFood) return;                       // お菓子・飲み物などは除く
        out.push({ id: e.id + ":" + i, raw: it.name, name: f.name || it.name, kind: f.kind, days: Math.max(1, f.days || 5),
          bought: e.date, source: "scan", store: e.store || "" });
      });
    }
    return out;
  }
  function manualLots() {
    return load(K_MANUAL, []).map(m => ({ ...m, raw: m.name, bought: m.added, source: "manual" }));
  }

  /* ---- 1ロットの「今の残り量」を予想する
     ・買った日を1（たっぷり）として、目安日数×1.2 で0になるペースで減る
       （冷蔵庫の物は毎日少しずつ使う、という前提）
     ・自分で直した値／「作った」で減らした値があれば、その日からまた減っていく
     ・常備品は減らない ---- */
  function estimate(l, state, now) {
    const age = now - dnum(l.bought);
    const span = l.days * 1.2;
    const st = state[l.id];
    let left;
    if (l.always) left = st ? st.left : 1;
    else if (st) left = st.left - Math.max(0, now - dnum(st.at)) / span;
    else left = 1 - age / span;
    left = Math.max(0, Math.min(1, left));
    const daysLeft = l.always ? null : l.days - age;     // 目安日数まであと何日
    return { ...l, age, left, daysLeft };
  }

  /* ---- 画面に出す在庫一覧（同じ名前はまとめる）
     返り値：[{name, kind, left, daysLeft, lots:[…], count, urgent, expired, always, bought}] ---- */
  function groups() {
    const now = dnum(todayStr()), state = load(K_STATE, {});
    const lots = [...scanLots(false), ...manualLots()].map(l => estimate(l, state, now))
      .filter(l => l.left > 0.04)                                              // ほぼ使い切った物は消す
      .filter(l => l.always || l.daysLeft >= -EXPIRED_KEEP);                    // 古すぎる物は消す
    const map = new Map();
    for (const l of lots) {
      const key = l.name;
      const g = map.get(key) || { name: l.name, kind: l.kind, lots: [], left: 0, daysLeft: null, always: false, bought: l.bought };
      g.lots.push(l);
      g.left = Math.max(g.left, l.left);
      g.always = g.always || !!l.always;
      if (l.bought > g.bought) g.bought = l.bought;
      /* 一番早く期限が来るロットの日数を代表にする */
      if (l.daysLeft != null && (g.daysLeft == null || l.daysLeft < g.daysLeft)) g.daysLeft = l.daysLeft;
      map.set(key, g);
    }
    return [...map.values()].map(g => ({
      ...g,
      count: g.lots.length,
      expired: g.daysLeft != null && g.daysLeft < 0,
      urgent: g.daysLeft != null && g.daysLeft <= 1,       // 今日・明日まで → 早めに使いたい
    })).sort((a, b) => (a.daysLeft ?? 999) - (b.daysLeft ?? 999) || a.name.localeCompare(b.name, "ja"));
  }

  /* ================= 変更する ================= */
  /* 残り量を直す（その名前のロットすべてに同じ値を入れる） */
  function setLeft(name, left) {
    const state = load(K_STATE, {}), at = todayStr();
    for (const l of findLots(name)) state[l.id] = { left, at };
    save(K_STATE, state);
  }
  /* 料理に使った：all=true なら使い切り、false なら少し減らす */
  function consume(name, all) {
    const g = groups().find(x => x.name === name);
    if (!g || g.always) return;   // 常備品（米・調味料など）は減らさない
    if (all) return setLeft(name, 0);
    setLeft(name, Math.max(0.15, g.left - 0.4));
  }
  function findLots(name) {
    return [...scanLots(false), ...manualLots()].filter(l => l.name === name);
  }

  /* 手で食材を追加（家にある物など） */
  function addManual(name, opt) {
    const f = FoodRules.classify(name);
    const list = load(K_MANUAL, []);
    list.push({ id: "m_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), name: name.trim(),
      kind: opt.kind || f.kind, days: opt.days || f.days || 7, added: todayStr(), always: !!opt.always });
    save(K_MANUAL, list);
  }
  /* 1つの食材（グループ）の設定を直す：名前・種類・日数・常備 */
  function editGroup(name, patch) {
    /* 手で追加した物は、その物を直接書き換える */
    const man = load(K_MANUAL, []);
    let touched = false;
    man.forEach(m => { if (m.name === name) { Object.assign(m, pick(patch, ["name", "kind", "days", "always"])); touched = true; } });
    if (touched) save(K_MANUAL, man);
    /* レシートから来た物は「品目名ごとの判断」を自分の修正として保存 */
    const raws = new Set(scanLots(false).filter(l => l.name === name).map(l => l.raw));
    for (const raw of raws) setUserInfo(raw, pick(patch, ["name", "kind", "days"]));
  }
  /* 在庫から外す：手で追加した物は削除、レシートの物は残り0にする */
  function remove(name) {
    save(K_MANUAL, load(K_MANUAL, []).filter(m => m.name !== name));
    setLeft(name, 0);
  }
  /* 「食材じゃない」と教える（次から在庫に入らない） */
  function markNotFood(name) {
    const raws = new Set(scanLots(false).filter(l => l.name === name).map(l => l.raw));
    for (const raw of raws) setUserInfo(raw, { food: false });
  }
  const pick = (o, keys) => Object.fromEntries(keys.filter(k => o[k] !== undefined).map(k => [k, o[k]]));

  /* ---- バックアップ用（index.html のバックアップに一緒に入れる） ---- */
  function exportData() { return { info: load(K_INFO, {}), state: load(K_STATE, {}), manual: load(K_MANUAL, []) }; }
  function importData(d) {
    if (!d) return;
    if (d.info) save(K_INFO, { ...d.info, ...load(K_INFO, {}) });
    if (d.state) save(K_STATE, { ...d.state, ...load(K_STATE, {}) });
    if (Array.isArray(d.manual)) { const have = new Set(load(K_MANUAL, []).map(m => m.id)); save(K_MANUAL, [...load(K_MANUAL, []), ...d.manual.filter(m => !have.has(m.id))]); }
  }

  return { LEVELS, levelLabel, groups, unknownRaws, saveInfos, setLeft, consume, addManual, editGroup, remove, markNotFood, exportData, importData };
})();
