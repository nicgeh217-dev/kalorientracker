import { tr } from './i18n.js';

const DB_NAME = 'kalorientracker';
const STORES = ['products', 'meals', 'weights', 'settings', 'days', 'exercises', 'workouts', 'vitals', 'tasks'];
let dbPromise = null;

function open() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 5);
    req.onupgradeneeded = (e) => {
      const db = req.result;
      if (e.oldVersion < 1) {
        db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
        const meals = db.createObjectStore('meals', { keyPath: 'id', autoIncrement: true });
        meals.createIndex('dateKey', 'dateKey');
        db.createObjectStore('weights', { keyPath: 'date' });
        db.createObjectStore('settings');
      }
      if (e.oldVersion < 2) {
        // Fotos, die offline aufgenommen wurden und auf Auswertung warten (nicht Teil der Sicherung).
        db.createObjectStore('queue', { keyPath: 'id', autoIncrement: true });
      }
      if (e.oldVersion < 3) {
        // Tagesstatus (Ruhetag/Krank), Übungen und Trainingseinheiten.
        db.createObjectStore('days', { keyPath: 'dateKey' });
        db.createObjectStore('exercises', { keyPath: 'id', autoIncrement: true });
        db.createObjectStore('workouts', { keyPath: 'id', autoIncrement: true }).createIndex('dateKey', 'dateKey');
      }
      if (e.oldVersion < 4) {
        // Tageszusammenfassungen aus Health Connect (Schritte, Kalorien, Ruhepuls, Schlaf, Fitbit-Trainings).
        db.createObjectStore('vitals', { keyPath: 'dateKey' });
      }
      if (e.oldVersion < 5) {
        // Aufgaben und Fristen der Übersicht.
        db.createObjectStore('tasks', { keyPath: 'id', autoIncrement: true });
      }
    };
    req.onsuccess = () => {
      document.getElementById('db-blocked-banner')?.remove();
      req.result.onversionchange = () => req.result.close(); // ein späteres Upgrade soll nie an dieser Verbindung hängen
      resolve(req.result);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => {
      document.body?.append(Object.assign(document.createElement('div'), { id: 'db-blocked-banner', className: 'banner', role: 'status', textContent: tr('Bitte schließe andere Fenster oder Tabs der App, damit das Update fertig werden kann.') }));
    };
  });
  return dbPromise;
}

const wrap = (req) => new Promise((resolve, reject) => {
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});

// Wartet, bis eine Transaktion mit mehreren Schreibvorgängen fertig ist.
const txDone = (tx) => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = () => reject(tx.error);
  tx.onabort = () => reject(tx.error ?? new Error(tr('Abgebrochen')));
});

async function store(name, mode = 'readonly') {
  const db = await open();
  return db.transaction(name, mode).objectStore(name);
}

async function getAll(name) {
  return wrap((await store(name)).getAll());
}

export async function addProduct(p) {
  const { id, ...rest } = p;
  return wrap((await store('products', 'readwrite')).add(rest));
}
export const listProducts = () => getAll('products');
export async function getProduct(id) {
  return wrap((await store('products')).get(id));
}
export async function deleteProduct(id) {
  await wrap((await store('products', 'readwrite')).delete(id));
}
export async function updateProduct(p) {
  await wrap((await store('products', 'readwrite')).put(p));
}

// Meldet jede Änderung an den Mahlzeiten (für das Widget der Android-App).
let mealsListener = null;
export const onMealsChanged = (fn) => { mealsListener = fn; };

export async function addMeal(m) {
  // createdAt: wann eingetragen (für Zusammenhänge mit der Uhrzeit, nachgetragene Mahlzeiten erkennen).
  const { id, ...rest } = { createdAt: new Date().toISOString(), ...m };
  const newId = await wrap((await store('meals', 'readwrite')).add(rest));
  mealsListener?.();
  return newId;
}
export async function mealsForDate(dateKey) {
  const s = await store('meals');
  const list = await wrap(s.index('dateKey').getAll(dateKey));
  return list.sort((a, b) => a.timestamp.localeCompare(b.timestamp));
}
export const listMeals = () => getAll('meals');
export async function updateMeal(m) {
  await wrap((await store('meals', 'readwrite')).put(m));
  mealsListener?.();
}
// Stellt einen gelöschten Eintrag mit derselben ID wieder her ("Rückgängig").
export async function restoreMeal(m) {
  await wrap((await store('meals', 'readwrite')).put(m));
  mealsListener?.();
}
export async function restoreProduct(p) {
  await wrap((await store('products', 'readwrite')).put(p));
}
export async function deleteMeal(id) {
  await wrap((await store('meals', 'readwrite')).delete(id));
  mealsListener?.();
}

export async function setWeight(dateKey, kg) {
  await wrap((await store('weights', 'readwrite')).put({ date: dateKey, kg }));
}
// Gewichte aus Health Connect (mit source: 'health'). Einträge aus der App werden vorher ausgefiltert, siehe weightsToImport.
export async function putWeights(list) {
  const s = await store('weights', 'readwrite');
  for (const w of list) s.put(w);
  await txDone(s.transaction);
}
export async function listWeights() {
  const list = await getAll('weights');
  return list.sort((a, b) => a.date.localeCompare(b.date));
}

export async function getSettings() {
  const s = await wrap((await store('settings')).get('main'));
  return { calorieGoal: null, geminiKey: null, ...(s ?? {}) };
}
export async function saveSettings(s) {
  await wrap((await store('settings', 'readwrite')).put(s, 'main'));
}

export async function exportAll() {
  const [products, meals, weights, settings, days, exercises, workouts, vitals, tasks] = await Promise.all([
    getAll('products'), getAll('meals'), getAll('weights'), getSettings(), getAll('days'), getAll('exercises'), getAll('workouts'), getAll('vitals'), getAll('tasks'),
  ]);
  return { products, meals, weights, settings, days, exercises, workouts, vitals, tasks };
}

// ---------- Vitaldaten (Health Connect) ----------
export async function putVitalsDays(days) {
  const s = await store('vitals', 'readwrite');
  for (const d of days) s.put(d);
  await txDone(s.transaction);
}
export async function listVitals() {
  return (await getAll('vitals')).sort((a, b) => a.dateKey.localeCompare(b.dateKey));
}
export async function vitalsForDate(dateKey) {
  return wrap((await store('vitals')).get(dateKey));
}

export async function setDayStatus(dateKey, status) {
  const s = await store('days', 'readwrite');
  await wrap(status ? s.put({ dateKey, status }) : s.delete(dateKey));
}
export const listDayStatuses = () => getAll('days');

// ---------- Training ----------
export async function addExercise(e) {
  const { id, ...rest } = e;
  return wrap((await store('exercises', 'readwrite')).add(rest));
}
export const listExercises = () => getAll('exercises');
export async function updateExercise(e) {
  await wrap((await store('exercises', 'readwrite')).put(e));
}
export async function deleteExercise(id) {
  await wrap((await store('exercises', 'readwrite')).delete(id));
}

export async function addWorkout(w) {
  const { id, ...rest } = w;
  return wrap((await store('workouts', 'readwrite')).add(rest));
}
export async function updateWorkout(w) {
  await wrap((await store('workouts', 'readwrite')).put(w));
}
export async function deleteWorkout(id) {
  await wrap((await store('workouts', 'readwrite')).delete(id));
}
// Stellt eine gelöschte Einheit mit derselben ID wieder her ("Rückgängig").
export async function restoreWorkout(w) {
  await wrap((await store('workouts', 'readwrite')).put(w));
}
export const listWorkouts = () => getAll('workouts');
export async function workoutsForDate(dateKey) {
  const list = await wrap((await store('workouts')).index('dateKey').getAll(dateKey));
  return list.sort((a, b) => (a.startedAt ?? 0) - (b.startedAt ?? 0));
}

// Laufende Einheit (Entwurf) liegt in den Einstellungen, damit sie ein Neuladen übersteht. Sie ist nicht Teil der Sicherung.
export async function getTrainingDraft() {
  return (await getSettings()).trainingDraft ?? null;
}
export async function saveTrainingDraft(draft) {
  await saveSettings({ ...(await getSettings()), trainingDraft: draft });
}
export async function clearTrainingDraft() {
  const { trainingDraft, ...rest } = await getSettings();
  await saveSettings(rest);
}

// ---------- Aufgaben (Übersicht) ----------
// Meldet jede Änderung an den Aufgaben (für das Übersicht-Widget der Android-App).
let tasksListener = null;
export const onTasksChanged = (fn) => { tasksListener = fn; };
const tasksChanged = () => { try { tasksListener?.(); } catch { /* Widget zeigt dann den letzten Stand */ } };

export async function addTask(t) {
  const { id, ...rest } = t;
  const newId = await wrap((await store('tasks', 'readwrite')).add(rest));
  tasksChanged();
  return newId;
}
export const listTasks = () => getAll('tasks');
// put: ändert und stellt mit derselben ID wieder her ("Rückgängig").
export async function updateTask(t) {
  await wrap((await store('tasks', 'readwrite')).put(t));
  tasksChanged();
}
export async function deleteTask(id) {
  await wrap((await store('tasks', 'readwrite')).delete(id));
  tasksChanged();
}

// Ersetzt alles in einer Transaktion; bei Fehler wird nichts verändert.
export async function replaceAll(data) {
  const db = await open();
  const kept = await getSettings(); // Gerätezustand (Key, Online-Sicherung, Health Connect, Kalender, Mails) überlebt das Einspielen einer Sicherung
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES, 'readwrite');
    tx.oncomplete = () => { mealsListener?.(); resolve(); };
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error(tr('Import abgebrochen')));
    try {
      for (const name of STORES) tx.objectStore(name).clear();
      for (const p of data.products) tx.objectStore('products').put(p);
      for (const m of data.meals) tx.objectStore('meals').put(m);
      for (const w of data.weights) tx.objectStore('weights').put(w);
      for (const d of data.days ?? []) tx.objectStore('days').put(d);
      for (const x of data.exercises ?? []) tx.objectStore('exercises').put(x);
      for (const w of data.workouts ?? []) tx.objectStore('workouts').put(w);
      for (const v of data.vitals ?? []) tx.objectStore('vitals').put(v);
      for (const t of data.tasks ?? []) tx.objectStore('tasks').put(t);
      tx.objectStore('settings').put({ calorieGoal: null, ...data.settings, geminiKey: kept.geminiKey, ...(kept.onlineBackup ? { onlineBackup: kept.onlineBackup } : {}), ...(kept.health ? { health: kept.health } : {}), ...(kept.calendar ? { calendar: kept.calendar } : {}), ...(kept.mail ? { mail: kept.mail } : {}) }, 'main');
    } catch (e) {
      tx.abort();
      reject(e);
    }
  });
}

// ---------- Warteschlange (offline aufgenommene Fotos) ----------
// item: { blobs: Blob[], hint: string, dateKey: string, createdAt: string }
export async function addQueued(item) {
  const { id, ...rest } = item;
  return wrap((await store('queue', 'readwrite')).add(rest));
}
export async function listQueued() {
  const list = await getAll('queue');
  return list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}
export async function deleteQueued(id) {
  await wrap((await store('queue', 'readwrite')).delete(id));
}
