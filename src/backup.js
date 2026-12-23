import { localDateKey } from './logic.js';
import { tr } from './i18n.js';

// Gerätezustand (Key, letzte Sicherung, Snooze) gehört nicht in die Sicherungsdatei.
export function buildBackup(data, now) {
  const { geminiKey, lastBackupAt, backupSnoozedUntil, trainingDraft, onlineBackup, health, calendar, mail, insights, ...settings } = data.settings ?? {};
  return {
    version: 2,
    exportedAt: now.toISOString(),
    products: data.products.map(({ labelPhoto, ...p }) => p), // Etikettenfotos bleiben lokal
    meals: data.meals,
    weights: data.weights,
    days: data.days ?? [],
    exercises: data.exercises ?? [],
    workouts: data.workouts ?? [],
    // Vitaldaten aus Health Connect: Werte älter als 30 Tage ließen sich sonst nicht wiederherstellen. Ohne Abgleichzeit, damit nicht jeder Abgleich eine neue Sicherung auslöst.
    vitals: (data.vitals ?? []).map(({ syncedAt, ...d }) => d),
    tasks: data.tasks ?? [],
    settings,
  };
}

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

export function parseBackup(text) {
  let b;
  try {
    b = JSON.parse(text);
  } catch {
    return { ok: false, error: tr('Die Datei ist kein gültiges JSON.') };
  }
  if (!isObj(b) || (b.version !== 1 && b.version !== 2)) {
    return { ok: false, error: tr('Das ist keine Kalorientracker-Sicherung (Version 1 oder 2).') };
  }
  for (const k of ['products', 'meals', 'weights']) {
    if (!Array.isArray(b[k])) return { ok: false, error: tr`Feld "${k}" fehlt oder ist ungültig.` };
  }
  if (!isObj(b.settings)) return { ok: false, error: tr('Feld "settings" fehlt oder ist ungültig.') };
  if (!b.products.every((p) => isObj(p) && typeof p.name === 'string')) {
    return { ok: false, error: tr('Ein Produkt in der Datei ist ungültig.') };
  }
  if (!b.meals.every((m) => isObj(m) && typeof m.timestamp === 'string' && typeof m.dateKey === 'string')) {
    return { ok: false, error: tr('Eine Mahlzeit in der Datei ist ungültig (Zeitstempel fehlt).') };
  }
  if (!b.weights.every((w) => isObj(w) && typeof w.date === 'string' && typeof w.kg === 'number' && Number.isFinite(w.kg))) {
    return { ok: false, error: tr('Ein Gewichtseintrag in der Datei ist ungültig.') };
  }
  const days = b.days ?? [];
  const exercises = b.exercises ?? [];
  const workouts = b.workouts ?? [];
  const vitals = b.vitals ?? [];
  const tasks = b.tasks ?? [];
  for (const [k, v] of [['days', days], ['exercises', exercises], ['workouts', workouts], ['vitals', vitals], ['tasks', tasks]]) {
    if (!Array.isArray(v)) return { ok: false, error: tr`Feld "${k}" fehlt oder ist ungültig.` };
  }
  if (!days.every((d) => isObj(d) && typeof d.dateKey === 'string' && (d.status === 'rest' || d.status === 'sick'))) {
    return { ok: false, error: tr('Ein Tagesstatus in der Datei ist ungültig.') };
  }
  if (!exercises.every((x) => isObj(x) && typeof x.name === 'string')) return { ok: false, error: tr('Eine Übung in der Datei ist ungültig.') };
  if (!workouts.every((w) => isObj(w) && typeof w.dateKey === 'string' && Array.isArray(w.sets))) {
    return { ok: false, error: tr('Eine Trainingseinheit in der Datei ist ungültig.') };
  }
  if (!vitals.every((d) => isObj(d) && typeof d.dateKey === 'string')) return { ok: false, error: tr('Ein Tag mit Vitaldaten in der Datei ist ungültig.') };
  if (!tasks.every((t) => isObj(t) && typeof t.title === 'string' && typeof t.done === 'boolean' && (t.due == null || typeof t.due === 'string'))) {
    return { ok: false, error: tr('Eine Aufgabe in der Datei ist ungültig.') };
  }
  // Handbearbeitete Dateien: ungültiges Datum wird "ohne Datum", fehlende Anlagezeit 0 (stabile Reihenfolge).
  const cleanTasks = tasks.map((t) => ({ ...t, due: typeof t.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(t.due) ? t.due : null, createdAt: Number.isFinite(t.createdAt) ? t.createdAt : 0 }));
  return { ok: true, data: { products: b.products, meals: b.meals, weights: b.weights, days, exercises, workouts, vitals, tasks: cleanTasks, settings: b.settings } };
}

const dayNumber = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86400000;
};

// Wann soll die App an eine Sicherung erinnern?
// - noch nie gesichert: ab 3 Tagen mit Daten ("never")
// - zuletzt vor >= 7 Tagen und seitdem neue Daten ("old")
// snoozedUntil: 'YYYY-MM-DD', bis zu diesem Tag (ausschließlich) ist die Erinnerung ausgeblendet.
export function backupReminder({ lastBackupAt, firstDataDate, lastDataDate, snoozedUntil, today = new Date() }) {
  if (!firstDataDate) return null;
  const todayKey = localDateKey(today);
  if (snoozedUntil && snoozedUntil > todayKey) return null;
  if (lastBackupAt) {
    const backupKey = localDateKey(new Date(lastBackupAt));
    const days = dayNumber(todayKey) - dayNumber(backupKey);
    return days >= 7 && lastDataDate && lastDataDate > backupKey ? { kind: 'old', days } : null;
  }
  const days = dayNumber(todayKey) - dayNumber(firstDataDate);
  return days >= 3 ? { kind: 'never', days } : null;
}
