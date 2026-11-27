/* =====================================================================
   cooking/cook-store.js — 料理タブの「設定」と「履歴」を保存する
   ---------------------------------------------------------------------
   ・人数／時間／ジャンル／使える調理器具 … 前回の選択を覚えておく
   ・最後に提案された料理 … タブを開き直してもすぐ見られる（AIを無駄に呼ばない）
   ・作った料理の履歴 … AIが「最近と同じ料理」を避けるのに使う
   保存場所：localStorage の kb_cook（このiPhoneの中だけ）
   グローバル変数 CookStore を作る。
   ===================================================================== */
"use strict";

const CookStore = (() => {
  const KEY = "kb_cook";

  /* ---- 使える調理器具（初期値：オーブンなし・ガスコンロ＋魚焼きグリル・エアフライヤー） ---- */
  const TOOLS = [
    { id: "stove",     label: "ガスコンロ" },
    { id: "grill",     label: "魚焼きグリル" },
    { id: "airfryer",  label: "エアフライヤー" },
    { id: "microwave", label: "電子レンジ" },
    { id: "rice",      label: "炊飯器" },
    { id: "oven",      label: "オーブン" },
  ];
  const GENRES = ["おまかせ", "和食", "洋食", "中華", "エスニック", "スープ・汁物"];
  const TIMES = [["15", "15分"], ["30", "30分"], ["60", "じっくり"]];
  const PEOPLE = [["1", "1人"], ["2", "2人"], ["3", "3人"], ["4", "4人"]];

  const DEFAULT = {
    people: "2", time: "30", genre: "おまかせ", request: "",
    tools: { stove: true, grill: true, airfryer: true, microwave: true, rice: true, oven: false },
    basics: true,            // 塩・醤油・砂糖・油などの基本調味料は家にある前提にする
    last: null,              // 最後の提案 {at, recipes:[…], by:"ai"|"local"}
    hist: [],                // 作った料理 [{date, name}]（新しい順・最大30件）
  };

  /* ---- 読み込み（足りない項目は初期値で埋める） ---- */
  function get() {
    let s = null;
    try { s = JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { }
    return { ...DEFAULT, ...(s || {}), tools: { ...DEFAULT.tools, ...((s && s.tools) || {}) } };
  }
  function set(patch) {
    const s = { ...get(), ...patch };
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { }
    return s;
  }
  /* 作った料理を履歴に追加 */
  function addHist(name) {
    const d = new Date(), date = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    set({ hist: [{ date, name }, ...get().hist].slice(0, 30) });
  }
  /* 使える器具の名前一覧（AIへの指示に使う） */
  function toolNames(s) { return TOOLS.filter(t => s.tools[t.id]).map(t => t.label); }
  function noToolNames(s) { return TOOLS.filter(t => !s.tools[t.id]).map(t => t.label); }

  return { TOOLS, GENRES, TIMES, PEOPLE, get, set, addHist, toolNames, noToolNames };
})();
