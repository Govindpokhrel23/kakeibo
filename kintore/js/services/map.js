// =============================================================
// services/map.js
// 地図の表示（Leaflet + OpenStreetMap：無料・APIキー不要）
// 走ったルートを「赤く光る線」で描く
// =============================================================

const LEAFLET_VER = '1.9.4';
let loading = null;

/** Leaflet を必要な時だけ読み込む（アプリの起動を遅くしないため） */
export function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = `https://unpkg.com/leaflet@${LEAFLET_VER}/dist/leaflet.css`;
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = `https://unpkg.com/leaflet@${LEAFLET_VER}/dist/leaflet.js`;
      js.onload = () => resolve(window.L);
      js.onerror = () => { loading = null; reject(new Error('地図を読み込めませんでした（電波を確認）')); };
      document.head.appendChild(js);
    });
  }
  return loading;
}

/** 地図をつくる  center: [緯度, 経度] */
export async function createMap(el, center = [34.99, 137.0]) {
  const L = await loadLeaflet();
  el.innerHTML = '';
  const map = L.map(el, { zoomControl: false, attributionControl: true }).setView(center, 16);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '© OpenStreetMap',
  }).addTo(map);
  return map;
}

/** 点のリストを「区間ごとの線」に分ける（一時停止の所で切る） */
function toSegments(points) {
  const segs = [];
  let cur = [];
  points.forEach((p) => {
    if (p[3] && cur.length) { segs.push(cur); cur = []; }
    cur.push([p[0], p[1]]);
  });
  if (cur.length) segs.push(cur);
  return segs;
}

/**
 * ルートを描く
 * @param map
 * @param points  [[緯度, 経度, 秒, 区切り], ...]
 * @param opts.splits     1kmごとの印 [{km, lat, lng, lapSec, steps}]
 * @param opts.describe   線をタップした時の説明文を返す関数 (点の番号) => 文字
 * @param opts.live       記録中なら true（今いる場所を点滅させる）
 * @returns 描いたものの入れ物（消す時は group.remove()）
 */
export function drawRoute(map, points, opts = {}) {
  const L = window.L;
  const group = L.layerGroup().addTo(map);
  if (!points.length) return group;

  toSegments(points).forEach((seg) => {
    // ① 外側：太くて半透明の赤（光っているように見せる）
    L.polyline(seg, { color: '#ff2a2a', weight: 16, opacity: 0.28, className: 'route-glow', interactive: false }).addTo(group);
    // ② 内側：細くてはっきりした赤
    const core = L.polyline(seg, { color: '#ff1414', weight: 5, opacity: 1, className: 'route-core' }).addTo(group);

    // 線をタップ → 一番近い点の「時間・距離・歩数」を表示
    if (opts.describe) {
      core.on('click', (e) => {
        const idx = nearestIndex(points, e.latlng);
        L.popup().setLatLng(e.latlng).setContent(opts.describe(idx)).openOn(map);
      });
    }
  });

  // スタート地点（緑）
  const first = points[0];
  L.circleMarker([first[0], first[1]], { radius: 7, color: '#fff', weight: 3, fillColor: '#16a34a', fillOpacity: 1 })
    .bindPopup('スタート').addTo(group);

  // 1kmごとの印
  (opts.splits || []).forEach((s) => {
    L.marker([s.lat, s.lng], {
      icon: L.divIcon({ className: 'km-pin', html: `<span>${s.km}</span>`, iconSize: [24, 24] }),
    }).bindPopup(opts.splitText ? opts.splitText(s) : `${s.km}km`).addTo(group);
  });

  // 最後の点：記録中は点滅、終わったらゴール
  const last = points[points.length - 1];
  if (opts.live) {
    L.marker([last[0], last[1]], {
      icon: L.divIcon({ className: 'me-pin', html: '<span></span>', iconSize: [22, 22] }),
      interactive: false,
    }).addTo(group);
  } else if (points.length > 1) {
    L.circleMarker([last[0], last[1]], { radius: 7, color: '#fff', weight: 3, fillColor: '#111', fillOpacity: 1 })
      .bindPopup('ゴール').addTo(group);
  }
  return group;
}

/** タップした場所に一番近い点の番号 */
function nearestIndex(points, latlng) {
  let best = 0;
  let bestD = Infinity;
  points.forEach((p, i) => {
    const d = (p[0] - latlng.lat) ** 2 + (p[1] - latlng.lng) ** 2;
    if (d < bestD) { bestD = d; best = i; }
  });
  return best;
}

/** ルート全体が見えるように地図を合わせる */
export function fitRoute(map, points) {
  if (!points.length) return;
  if (points.length === 1) { map.setView([points[0][0], points[0][1]], 17); return; }
  map.fitBounds(points.map((p) => [p[0], p[1]]), { padding: [30, 30] });
}
