// =============================================================
// views/graph.js
// グラフ画面：体重の変化（30日）・毎日の収支（14日）・1週間のまとめ
// =============================================================
import { getData, getDay } from '../storage.js';
import { summarizeDay, KCAL_PER_KG_FAT } from '../calc.js';
import { lineChart, balanceBars } from '../components/charts.js';
import { todayStr, addDays, formatShort } from '../utils.js';

export function renderGraph(el) {
  const { profile } = getData();
  const today = todayStr();
  const days30 = Array.from({ length: 30 }, (_, i) => addDays(today, i - 29));

  // ---- 体重 ----
  const weights = days30.map((d) => ({ label: formatShort(d), v: getDay(d).weight }));
  const logged = weights.filter((p) => p.v != null);
  const first = logged[0]?.v;
  const last = logged[logged.length - 1]?.v;

  // ---- 収支（食事を記録した日だけ） ----
  const days14 = days30.slice(-14).map((d) => {
    const s = summarizeDay(d);
    return { label: formatShort(d), v: s.hasMeals ? s.balance : null };
  });

  // ---- この7日のまとめ ----
  const week = days30.slice(-7).map(summarizeDay).filter((s) => s.hasMeals);
  const weekSum = week.reduce((a, s) => a + s.balance, 0);
  const weekKg = weekSum / KCAL_PER_KG_FAT;
  const goodDays = week.filter((s) => s.balance < 0).length;

  el.innerHTML = `
    <section class="card">
      <h3>📅 この7日間</h3>
      ${week.length ? `
        <div class="stats3">
          <div><div class="label">記録した日</div><div class="num">${week.length}日</div></div>
          <div><div class="label">痩せた日</div><div class="num green">${goodDays}日</div></div>
          <div><div class="label">脂肪換算</div><div class="num ${weekKg < 0 ? 'green' : 'red'}">${weekKg > 0 ? '+' : ''}${weekKg.toFixed(2)}kg</div></div>
        </div>` : '<div class="empty">食事を記録するとここに出ます</div>'}
    </section>

    <section class="card">
      <h3>⚖️ 体重（30日）</h3>
      ${lineChart(weights, { goal: profile.goalWeight })}
      ${first != null && last != null ? `
        <div class="kv"><span>30日の変化</span><span class="${last - first <= 0 ? 'green' : 'red'}">${last - first > 0 ? '+' : ''}${(last - first).toFixed(1)} kg</span></div>
        <div class="kv"><span>目標まで</span><span>あと ${Math.max(0, last - profile.goalWeight).toFixed(1)} kg</span></div>` : ''}
    </section>

    <section class="card">
      <h3>🔥 毎日の収支（14日）</h3>
      ${balanceBars(days14)}
      <p class="muted small">緑＝痩せる方向（食べた量 ＜ 使った量）／赤＝太る方向</p>
    </section>

    <p class="muted small center">体重は水分で1日1〜2kg動きます。グラフの「流れ」を見てください</p>
  `;
}
