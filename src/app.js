import { registerRenderer, showView, refreshCurrent, currentView } from './nav.js';
import { renderToday } from './views/today.js';
import { startScan, startScanWithFiles, startScanWithPicker } from './views/scan.js';
import { pushToWidget, takeWidgetAction, widgetPayload } from './native-widget.js';
import { runHealthSync } from './views/health-ui.js';
import { runUpdateCheck } from './views/update-ui.js';
import { localDateKey } from './logic.js';
import { parseLaunchAction } from './launch.js';
import { takeSharedItems } from './share-inbox.js';
import { renderProducts } from './views/products.js';
import { renderHistory } from './views/history.js';
import { openAddMenu } from './views/add-menu.js';
import { renderWeight } from './views/weight.js';
import { renderSettings } from './views/settings.js';
import { renderMore } from './views/more.js';
import { renderTraining } from './views/training.js';
import { renderDashboard } from './views/dashboard.js';
import { startViewOf } from './dashboard-data.js';
import { listQueued, mealsForDate, onMealsChanged, getSettings, listVitals, listProducts, listMeals, listWeights, listTasks, onTasksChanged } from './db.js';
import { shouldShowWelcome } from './welcome.js';
import { openWorkout } from './views/workout.js';
import { toast, el } from './dom.js';
import { requestPersistence } from './storage-persist.js';
import { shouldShowSplash, splashAlreadyShown, runSplash } from './splash.js';
import { maybeAutoBackup } from './online-backup.js';
import { liveDeps } from './views/online-backup-ui.js';
import { applyTheme } from './theme.js';
import { tr } from './i18n.js';
import { translatePage } from './page-text.js';

translatePage();

registerRenderer('today', renderToday);
registerRenderer('dashboard', renderDashboard);
registerRenderer('products', renderProducts);
registerRenderer('history', renderHistory);
registerRenderer('weight', renderWeight);
registerRenderer('more', renderMore);
registerRenderer('training', renderTraining);
registerRenderer('settings', renderSettings);

document.getElementById('fab').addEventListener('click', () => openAddMenu());

document.getElementById('nav').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-view]');
  if (b) showView(b.dataset.view);
});

// Wieder online: auf wartende Fotos hinweisen.
window.addEventListener('online', async () => {
  const n = (await listQueued()).length;
  if (n) toast(n > 1 ? tr`Du bist wieder online. ${n} Einträge warten auf Auswertung.` : tr('Du bist wieder online. 1 Eintrag wartet auf Auswertung.'), tr('Ansehen'), () => showView('today'));
  refreshCurrent();
});
window.addEventListener('offline', () => refreshCurrent());

// Nach der Rückkehr aus dem Hintergrund (z. B. am nächsten Morgen) neu zeichnen,
// damit "Heute" nicht den Stand von gestern zeigt.
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && !document.querySelector('.sheet')) refreshCurrent();
});

// Neue App-Version: Sobald ein neuer Service Worker übernimmt, bieten wir "Neu laden" an.
function showUpdateBanner() {
  if (document.getElementById('update-banner')) return;
  document.body.append(el('div', { id: 'update-banner', role: 'status' },
    el('span', {}, tr('Neue Version verfügbar. Lade neu, wenn du gerade nichts bearbeitest.')),
    el('button', { onClick: () => location.reload() }, tr('Neu laden'))));
}

// In der Android-App (Capacitor) liefert die App die Dateien selbst aus, dort gibt es keinen Service Worker.
const isNativeApp = Boolean(globalThis.Capacitor?.isNativePlatform?.());

if ('serviceWorker' in navigator && !isNativeApp) {
  const hadController = Boolean(navigator.serviceWorker.controller); // Erstinstallation löst keinen Hinweis aus
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController) showUpdateBanner(); });
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const check = () => reg.update().catch(() => {});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    setInterval(check, 30 * 60 * 1000);
  }).catch(() => {});
}

// Start über Kurzbefehl (langes Drücken aufs Icon) oder "Teilen in die App".
// Android-Widget: bekommt nach jeder Änderung die Tageszahl. Ein Tipp darauf öffnet hier die Kamera.
// Kam der Start über das Übersicht-Widget, bleibt die Übersicht offen, auch wenn "Heute" als Start eingestellt ist.
let openedFromWidget = false;

function connectWidget() {
  const sync = async () => {
    const dateKey = localDateKey(new Date());
    await pushToWidget(widgetPayload({ dateKey, meals: await mealsForDate(dateKey), settings: await getSettings(), vitals: await listVitals(), tasks: await listTasks() }));
  };
  const openAction = async () => {
    const action = await takeWidgetAction();
    if (action === 'camera') startScanWithPicker({ camera: true });
    else if (action === 'barcode') startScan();
    else if (action === 'dashboard') { openedFromWidget = true; await showView('dashboard'); }
    else if (action === 'workout') { await showView('training'); openWorkout(); }
    else if (action === 'weight') {
      await showView('weight');
      document.querySelector('#view-weight input[inputmode="decimal"]')?.focus();
    }
  };
  onMealsChanged(sync);
  onTasksChanged(sync);
  window.addEventListener('widgetsync', sync);
  window.addEventListener('widgetaction', openAction);
  document.addEventListener('visibilitychange', () => {
    sync(); // auch beim Verlassen der App: das Widget zeigt dann den letzten Stand
    if (document.hidden) return;
    openAction();
  });
  sync();
  openAction();
  return sync;
}

async function handleLaunch() {
  const action = parseLaunchAction(location.search);
  if (!action) return;
  history.replaceState(null, '', location.pathname); // Adresse aufräumen, damit ein Neuladen nichts doppelt auslöst
  if (action === 'scan') return startScan();
  if (action === 'weight') {
    await showView('weight');
    document.querySelector('#view-weight input[inputmode="decimal"]')?.focus();
    return undefined;
  }
  const { files, text } = await takeSharedItems();
  if (files.length || text) return startScanWithFiles(files, text);
  toast(tr('Es sind keine Fotos angekommen.'));
  return undefined;
}

const splash = document.getElementById('splash');
if (splash) {
  const show = shouldShowSplash({
    navigationType: performance.getEntriesByType('navigation')[0]?.type ?? 'navigate',
    launchAction: parseLaunchAction(location.search),
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    shownThisSession: splashAlreadyShown(),
  });
  try {
    if (show) runSplash(splash); else splash.remove();
  } catch {
    splash.remove(); // ein Fehler in der Animation darf die App nie verdecken
  }
}

// Design aus den Einstellungen (index.html hat es aus dem Zwischenspeicher schon vorab gesetzt).
if (isNativeApp) getSettings().then((s) => applyTheme(s.theme)).catch(() => {});

// Übersicht nur in der Android-App (lokal zum Testen auch im Browser). Startet dort, außer in den Einstellungen ist "Heute" gewählt.
// Hat der Start schon eine andere Ansicht geöffnet (z. B. Widget-Aktion), bleibt sie.
const withDashboard = isNativeApp || location.hostname === 'localhost';
if (withDashboard) document.querySelector('#nav button[data-view="dashboard"]').hidden = false;
showView(withDashboard ? 'dashboard' : 'today');
if (withDashboard) {
  Promise.all([getSettings(), listProducts(), listMeals(), listWeights()]).then(([settings, products, meals, weights]) => {
    const welcome = shouldShowWelcome({ products, meals, weights, settings });
    if (startViewOf(settings, true, welcome, openedFromWidget) === 'today' && currentView() === 'dashboard') showView('today');
  }, () => {});
}
handleLaunch();
if (isNativeApp) {
  const syncWidget = connectWidget();
  // Health Connect: beim Start und bei jeder Rückkehr, höchstens alle 5 Minuten, still im Hintergrund.
  Promise.resolve(runHealthSync()).then(syncWidget, () => {});
  setTimeout(() => runUpdateCheck(), 6000); // Update-Hinweis, höchstens alle 12 Stunden
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { Promise.resolve(runHealthSync()).then(syncWidget, () => {}); runUpdateCheck(); } });
}
requestPersistence(); // Ergebnis steht in den Einstellungen, Chrome entscheidet selbst

// Online-Sicherung: beim Öffnen und bei der Rückkehr in die App, still und nur wenn fällig.
let backingUp = false;
const autoBackup = () => {
  if (backingUp) return;
  backingUp = true;
  maybeAutoBackup(liveDeps).finally(() => { backingUp = false; });
};
setTimeout(autoBackup, 4000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(autoBackup, 1500); });
