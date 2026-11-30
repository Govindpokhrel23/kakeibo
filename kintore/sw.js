// =============================================================
// sw.js（Service Worker）
// 電波がなくてもアプリが開けるように、ファイルをiPhoneに保存しておく
// ※ ファイルを更新したら CACHE の番号を上げる（v1 → v2）
// =============================================================
const CACHE = 'kintore-v4';

const FILES = [
  './',
  'index.html',
  'manifest.json',
  'css/style.css',
  'icons/icon-180.png',
  'icons/icon-512.png',
  'js/app.js',
  'js/router.js',
  'js/state.js',
  'js/storage.js',
  'js/utils.js',
  'js/ui.js',
  'js/calc.js',
  'js/data/foods.js',
  'js/data/exercises.js',
  'js/services/gemini.js',
  'js/components/food-sheet.js',
  'js/components/charts.js',
  'js/views/home.js',
  'js/views/meal.js',
  'js/views/exercise.js',
  'js/views/graph.js',
  'js/views/settings.js',
  'js/views/run.js',
  'js/services/gps-tracker.js',
  'js/services/map.js',
  'js/services/health-import.js',
  'js/components/run-detail.js',
  'js/services/gpx-import.js',
];

// インストール時：全ファイルを保存
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
  self.skipWaiting();
});

// 新しい版になったら古い保存を消す
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

// 読み込み時：まずネットから最新を取り、ダメなら保存してある物を使う
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // AI通信などは触らない
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
