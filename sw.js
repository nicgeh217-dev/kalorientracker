const CACHE = 'kalorientracker-v59';
const PRODUCT_CACHE = 'produkte-2026-12-23-2b527b26'; // Produktdatenbank: eigener Speicher, damit nicht jedes App-Update sie neu lädt. Den Namen gibt scripts/build-products.mjs aus.
const SHARE_CACHE = 'shared-v1'; // Fotos, die per "Teilen" in die App kamen (werden von der App abgeholt und gelöscht)
const ASSETS = [
  './', './index.html', './styles.css', './styles-app.css', './themes.css', './manifest.webmanifest', './manifest.en.webmanifest', './privacypolicy.html',
  './icons/icon-192.png', './icons/icon-512.png',
  './src/app.js', './src/nav.js', './src/dom.js', './src/logic.js', './src/db.js',
  './src/views/today.js', './src/views/meal-form.js', './src/views/scan.js',
  './src/gemini.js', './src/gemini-parse.js', './src/uncertain.js', './src/gemini-retry.js', './src/overview.js', './src/state.js', './src/backup.js', './src/backup-share.js', './src/storage-persist.js', './src/welcome.js', './src/backup-import.js', './src/pet.js', './src/views/fox.js', './src/views/pet-sheet.js', './src/weight-input.js',
  './src/i18n.js', './src/en.js', './src/page-text.js', './src/calendar.js', './src/amount.js', './src/notices.js', './src/views/history.js', './src/views/add-menu.js', './src/launch.js', './src/share-inbox.js',
  './fonts/barlow-condensed-700i.woff2', './fonts/barlow-condensed-800i.woff2', './fonts/figtree.woff2', './fonts/OFL.txt',
  './src/views/products.js', './src/views/product-form.js', './src/goals.js', './src/nutrients.js', './src/splash.js', './src/training.js', './src/native-camera.js', './src/native-rest.js', './src/native-widget.js', './src/update-check.js', './src/build-info.js', './src/views/update-ui.js', './src/views/about-ui.js', './src/native-health.js', './src/health-sync.js', './src/health-send.js', './src/views/health-ui.js', './src/barcode.js', './src/product-name.js', './src/product-db.js', './src/native-scanner.js', './src/views/barcode-flow.js', './src/exercise-catalog.js', './src/vitals.js', './src/health-metrics.js', './src/vitals-view.js', './src/vitals-chart.js', './src/views/metric-chart.js', './src/insights.js', './src/views/insights-card.js', './src/views/body-card.js', './src/views/body-dash.js', './src/views/today-blocks.js', './src/week-kcal.js', './src/theme.js', './src/gemini-key.js', './src/crypto-backup.js', './src/gist.js', './src/online-backup.js', './src/views/online-backup-ui.js', './src/views/training.js', './src/views/workout.js', './src/views/curve-chart.js', './src/views/key-setup.js', './src/views/meal-drag.js', './src/slots.js', './src/week.js', './src/tasks.js', './src/dashboard-data.js', './src/views/tasks-ui.js', './src/views/dashboard.js', './src/agenda.js', './src/native-calendar.js', './src/mail.js', './src/native-mail.js', './src/views/mail-ui.js', './src/views/calendar-ui.js', './src/food-icons.js', './src/views/food-icons.js', './src/views/week-strip.js', './src/views/motion.js', './src/views/nutrient-rings.js', './src/views/more.js', './src/calorie.js', './src/views/calculator.js', './src/views/notes.js', './src/views/weight.js', './src/views/settings.js'
];

const shareUrl = (name) => new URL(`shared/${name}`, self.registration.scope).href;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => ![CACHE, SHARE_CACHE, PRODUCT_CACHE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// "Teilen in die App": Android schickt die Fotos per POST an ./share-target. Wir legen sie in einen eigenen Cache
// und leiten zur App weiter, die sie dort abholt (siehe src/share-inbox.js).
async function handleShare(request) {
  try {
    const data = await request.formData();
    const files = data.getAll('photos').filter((f) => typeof f !== 'string');
    const text = [data.get('title'), data.get('text')].filter((v) => typeof v === 'string' && v.trim()).join(' ').trim();
    await caches.delete(SHARE_CACHE);
    const cache = await caches.open(SHARE_CACHE);
    await Promise.all(files.map((f, i) => cache.put(shareUrl(i), new Response(f, { headers: { 'Content-Type': f.type || 'image/jpeg' } }))));
    await cache.put(shareUrl('meta'), new Response(JSON.stringify({ count: files.length, text })));
  } catch (err) {
    // Auch bei Fehlern zur App weiterleiten, sie zeigt dann "nichts empfangen".
  }
  return Response.redirect(new URL('./?action=shared', self.registration.scope).href, 303);
}

// Die Produktdatenbank wird erst bei der ersten Suche geladen und bleibt dann auf dem Gerät. Ohne Netz und ohne Kopie schlägt die Anfrage fehl.
async function productFile(request) {
  const cache = await caches.open(PRODUCT_CACHE);
  const hit = await cache.match(request.url);
  if (hit) return hit;
  const res = await fetch(request, { cache: 'no-cache' });
  if (res.ok) await cache.put(request.url, res.clone()).catch(() => {}); // Speicher voll: Die Suche geht trotzdem, nur nicht offline
  return res;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method === 'POST' && url.origin === self.location.origin && url.pathname.endsWith('/share-target')) {
    e.respondWith(handleShare(e.request));
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/data/produkte-de.txt')) {
    e.respondWith(productFile(e.request));
    return;
  }
  // Netzwerk zuerst (immer die neueste Version), Cache als Offline-Fallback.
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }) // immer beim Server nachfragen, nie 10 Minuten alten HTTP-Cache nutzen
      .then((res) => {
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request).then((hit) => hit || caches.match('./index.html')))
  );
});
