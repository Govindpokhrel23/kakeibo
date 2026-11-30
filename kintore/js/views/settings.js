// =============================================================
// views/settings.js
// 設定画面：体の情報・1日の上限kcal・AIキー・自動記録・バックアップ
// =============================================================
import {
  getData, updateProfile, updateSettings, exportJSON, importJSON, resetAll,
} from '../storage.js';
import { calcLimit, getWeightOn } from '../calc.js';
import { go, rerender } from '../router.js';
import { toast } from '../ui.js';
import { esc, fmt, todayStr } from '../utils.js';

const ACTIVITIES = [
  { v: 1.2, label: '座り仕事が中心（デスク・運転）' },
  { v: 1.375, label: '立ち仕事・よく歩く' },
  { v: 1.55, label: '力仕事・体を動かす仕事' },
];

export function renderSettings(el) {
  const { profile: p, settings: s } = getData();
  const first = !p.setupDone;
  const lim = calcLimit(p, s, getWeightOn(todayStr()));

  el.innerHTML = `
    ${first ? '<div class="notice">👋 まず体の情報を入れて「保存」を押してください</div>' : ''}

    <!-- 体の情報 -->
    <section class="card">
      <h3>🧍 体の情報</h3>
      <div class="field"><label>性別</label>
        <select id="sex" class="input">
          <option value="male" ${p.sex === 'male' ? 'selected' : ''}>男性</option>
          <option value="female" ${p.sex === 'female' ? 'selected' : ''}>女性</option>
        </select></div>
      <div class="grid2">
        <div class="field"><label>年齢</label><input id="age" type="number" inputmode="numeric" class="input" value="${p.age}"></div>
        <div class="field"><label>身長（cm）</label><input id="height" type="number" inputmode="decimal" class="input" value="${p.height}"></div>
        <div class="field"><label>今の体重（kg）</label><input id="weight" type="number" step="0.1" inputmode="decimal" class="input" value="${p.weight}"></div>
        <div class="field"><label>目標体重（kg）</label><input id="goal" type="number" step="0.1" inputmode="decimal" class="input" value="${p.goalWeight}"></div>
      </div>
      <div class="field"><label>ふだんの生活</label>
        <select id="activity" class="input">
          ${ACTIVITIES.map((a) => `<option value="${a.v}" ${a.v === p.activity ? 'selected' : ''}>${a.label}</option>`).join('')}
        </select></div>
    </section>

    <!-- 1日の上限 -->
    <section class="card">
      <h3>🎯 1日に食べる上限</h3>
      <div class="seg two">
        <button data-mode="auto" class="${s.limitMode !== 'manual' ? 'active' : ''}">自動で計算</button>
        <button data-mode="manual" class="${s.limitMode === 'manual' ? 'active' : ''}">自分で決める</button>
      </div>
      <div id="mode-auto" ${s.limitMode === 'manual' ? 'hidden' : ''}>
        <div class="field"><label>減らすペース</label>
          <select id="weeklyLoss" class="input">
            <option value="0.25" ${s.weeklyLoss === 0.25 ? 'selected' : ''}>ゆっくり（1週間 -0.25kg）</option>
            <option value="0.5" ${s.weeklyLoss === 0.5 ? 'selected' : ''}>ふつう（1週間 -0.5kg）おすすめ</option>
            <option value="0.75" ${s.weeklyLoss === 0.75 ? 'selected' : ''}>しっかり（1週間 -0.75kg）</option>
          </select></div>
      </div>
      <div id="mode-manual" ${s.limitMode === 'manual' ? '' : 'hidden'}>
        <div class="field"><label>上限（kcal）</label>
          <input id="manualLimit" type="number" inputmode="numeric" class="input" value="${s.manualLimit}"></div>
      </div>
      <div class="kv"><span>基礎代謝</span><span>${fmt(lim.bmr)} kcal</span></div>
      <div class="kv"><span>運動なしの1日の消費</span><span>${fmt(lim.tdee)} kcal</span></div>
      <div class="kv strong"><span>今の上限</span><span>${fmt(lim.limit)} kcal</span></div>
      ${lim.tooLow ? `<div class="notice warn">⚠️ ${fmt(lim.floor)}kcal より下は筋肉が落ちてリバウンドしやすいです</div>` : ''}
    </section>

    <button class="btn primary full" data-act="save">保存</button>

    <!-- AI -->
    <section class="card">
      <h3>🤖 AI（写真・文章でカロリー計算）</h3>
      <p class="muted small">空のままなら、かけ坊に入れたキーを自動で使います。iPhoneの中だけに保存されます。</p>
      <div class="field"><label>Gemini APIキー</label>
        <input id="geminiKey" class="input" type="password" autocomplete="off" value="${esc(s.geminiKey)}" placeholder="AIza..."></div>
      <div class="field"><label>モデル名（空なら自動）</label>
        <input id="geminiModel" class="input" value="${esc(s.geminiModel)}" placeholder="gemini-flash-latest"></div>
      <button class="btn sub full" data-act="save-ai">AI設定を保存</button>
    </section>

    <!-- 自動記録 -->
    <section class="card">
      <h3>⚡ iPhoneのデータを取り込む</h3>
      <p class="muted small">「ショートカット」でヘルスケアの数字をコピー → ホームの「📱 iPhoneのデータを取り込む」を押すと記録されます。</p>
      <ul class="howto">
        <li>ショートカット → ＋ で新しいショートカット（名前：筋トレに送る）</li>
        <li>「ヘルスケアサンプルを検索」：歩数・開始日が今日 → 「統計を計算」：合計</li>
        <li>同じように「歩行+走行距離」「アクティブエネルギー」も合計</li>
        <li>「テキスト」に下の文を入れて、3つの合計を差しこむ</li>
        <li>「クリップボードにコピー」→ 完成</li>
        <li>ウィジェットや背面タップに置くと、ワンタップで送れます</li>
      </ul>
      <div class="code">kintore steps=歩数 dist=距離 active=消費</div>
      <button class="btn ghost full" data-act="copy-url">この文をコピー</button>
    </section>

    <!-- バックアップ -->
    <section class="card">
      <h3>💾 バックアップ</h3>
      <div class="row gap">
        <button class="btn sub grow" data-act="export">書き出す</button>
        <label class="btn sub grow">読み込む<input type="file" accept="application/json,.json" id="import" hidden></label>
      </div>
      <button class="btn danger full" data-act="reset">全部のデータを消す</button>
    </section>
    <p class="muted small center">筋トレ v1.1 ・ データはこのiPhoneの中だけに保存</p>
  `;

  // ---- 上限モード切り替え ----
  let mode = s.limitMode;

  el.onclick = (e) => {
    const m = e.target.closest('[data-mode]');
    if (m) {
      mode = m.dataset.mode;
      el.querySelectorAll('[data-mode]').forEach((b) => b.classList.toggle('active', b === m));
      el.querySelector('#mode-auto').hidden = mode === 'manual';
      el.querySelector('#mode-manual').hidden = mode !== 'manual';
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    const val = (id) => el.querySelector(`#${id}`).value;

    if (act === 'save') {
      const profile = {
        sex: val('sex'),
        age: Number(val('age')),
        height: Number(val('height')),
        weight: Number(val('weight')),
        goalWeight: Number(val('goal')),
        activity: Number(val('activity')),
      };
      // 入力チェック
      if (!(profile.age >= 10 && profile.age <= 100) || !(profile.height >= 100 && profile.height <= 230)
        || !(profile.weight > 20 && profile.weight < 300) || !(profile.goalWeight > 20 && profile.goalWeight < 300)) {
        toast('年齢・身長・体重を正しく入れてください');
        return;
      }
      updateProfile({ ...profile, setupDone: true });
      updateSettings({
        limitMode: mode,
        weeklyLoss: Number(val('weeklyLoss')),
        manualLimit: Number(val('manualLimit')) || 1800,
      });
      toast('保存しました');
      if (first) go('home'); else rerender();
    }
    if (act === 'save-ai') {
      updateSettings({ geminiKey: val('geminiKey').trim(), geminiModel: val('geminiModel').trim() });
      toast('AI設定を保存しました');
    }
    if (act === 'copy-url') {
      navigator.clipboard?.writeText('kintore steps= dist= active=').then(() => toast('コピーしました'), () => toast('コピーできませんでした'));
    }
    if (act === 'export') {
      const blob = new Blob([exportJSON()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `kintore-${todayStr()}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    }
    if (act === 'reset' && confirm('本当に全部消しますか？（元に戻せません）')) {
      resetAll();
      go('home');
    }
  };

  // ---- バックアップ読み込み ----
  el.onchange = async (e) => {
    if (e.target.id !== 'import' || !e.target.files[0]) return;
    try {
      importJSON(await e.target.files[0].text());
      toast('読み込みました');
      go('home');
    } catch (err) {
      toast(err.message);
    }
  };
}
