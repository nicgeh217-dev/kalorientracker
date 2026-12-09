import test from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, parseBackup } from '../src/backup.js';

const data = {
  products: [{ id: 1, name: 'Kimbap', basis: 'per100g', kcal: 200 }],
  meals: [{ id: 1, timestamp: '2026-10-06T12:00:00.000Z', dateKey: '2026-10-06', kcal: 300 }],
  weights: [{ date: '2026-10-06', kg: 72.5 }],
  settings: { calorieGoal: 2200, geminiKey: 'SECRET' },
};
const now = new Date('2026-10-06T12:00:00Z');

test('buildBackup entfernt geminiKey', () => {
  const b = buildBackup(data, now);
  assert.equal(b.version, 2);
  assert.deepEqual(b.days, []);
  assert.equal(b.settings.calorieGoal, 2200);
  assert.ok(!('geminiKey' in b.settings));
  assert.equal(data.settings.geminiKey, 'SECRET');
});

test('Roundtrip ist ok', () => {
  const r = parseBackup(JSON.stringify(buildBackup(data, now)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.meals, data.meals);
});

test('kaputtes JSON -> Fehler', () => {
  assert.equal(parseBackup('{nope').ok, false);
});

test('fremde JSON-Datei -> Fehler', () => {
  assert.equal(parseBackup('{"hello":"world"}').ok, false);
  assert.equal(parseBackup('[1,2,3]').ok, false);
  assert.equal(parseBackup('null').ok, false);
});

test('falsche Version -> Fehler', () => {
  const b = { ...buildBackup(data, now), version: 3 };
  assert.equal(parseBackup(JSON.stringify(b)).ok, false);
});

test('meals kein Array -> Fehler', () => {
  const b = { ...buildBackup(data, now), meals: {} };
  assert.equal(parseBackup(JSON.stringify(b)).ok, false);
});

test('Mahlzeit ohne timestamp -> Fehler', () => {
  const b = buildBackup(data, now);
  b.meals = [{ id: 2, kcal: 5 }];
  const r = parseBackup(JSON.stringify(b));
  assert.equal(r.ok, false);
  assert.match(r.error, /Mahlzeit/);
});

test('Gewicht mit ungültigem kg -> Fehler', () => {
  const b = buildBackup(data, now);
  b.weights = [{ date: '2026-10-06', kg: 'viel' }];
  assert.equal(parseBackup(JSON.stringify(b)).ok, false);
});

import { backupReminder } from '../src/backup.js';

test('buildBackup entfernt Gerätezustand (letzte Sicherung, Snooze)', () => {
  const b = buildBackup({ ...data, settings: { ...data.settings, lastBackupAt: '2026-10-01T10:00:00.000Z', backupSnoozedUntil: '2026-10-20' } }, now);
  assert.ok(!('lastBackupAt' in b.settings));
  assert.ok(!('backupSnoozedUntil' in b.settings));
});

const today = new Date(2026, 9, 15); // 15.10.2026
const base = { lastBackupAt: null, firstDataDate: '2026-10-01', lastDataDate: '2026-10-14', snoozedUntil: null, today };

test('Erinnerung: keine Daten -> keine Erinnerung', () => {
  assert.equal(backupReminder({ ...base, firstDataDate: null, lastDataDate: null }), null);
});

test('Erinnerung: noch nie gesichert, Daten >= 3 Tage alt', () => {
  assert.deepEqual(backupReminder(base), { kind: 'never', days: 14 });
  assert.equal(backupReminder({ ...base, firstDataDate: '2026-10-13' }), null); // erst 2 Tage Daten
  assert.notEqual(backupReminder({ ...base, firstDataDate: '2026-10-12' }), null); // genau 3 Tage
});

test('Erinnerung: Sicherung >= 7 Tage alt und seitdem neue Daten', () => {
  const lastBackupAt = new Date(2026, 9, 8, 12, 0).toISOString(); // 7 Tage her
  assert.deepEqual(backupReminder({ ...base, lastBackupAt }), { kind: 'old', days: 7 });
});

test('Erinnerung: Sicherung jünger als 7 Tage -> keine', () => {
  const lastBackupAt = new Date(2026, 9, 9, 12, 0).toISOString(); // 6 Tage her
  assert.equal(backupReminder({ ...base, lastBackupAt }), null);
});

test('Erinnerung: alte Sicherung, aber seitdem keine neuen Daten -> keine', () => {
  const lastBackupAt = new Date(2026, 9, 1, 12, 0).toISOString();
  assert.equal(backupReminder({ ...base, lastBackupAt, lastDataDate: '2026-10-01' }), null);
});

test('Erinnerung: Später (Snooze) unterdrückt bis zum genannten Tag', () => {
  assert.equal(backupReminder({ ...base, snoozedUntil: '2026-10-18' }), null);
  assert.equal(backupReminder({ ...base, snoozedUntil: '2026-10-15' }) !== null, true); // Snooze gilt nur bis vor dem Tag
});

test('buildBackup entfernt trainingDraft und nimmt Training mit', () => {
  const b = buildBackup({ ...data, settings: { trainingDraft: { x: 1 }, calorieGoal: 1 }, days: [{ dateKey: '2026-10-06', status: 'rest' }], exercises: [{ id: 1, name: 'Bankdrücken' }], workouts: [{ id: 1, dateKey: '2026-10-06', sets: [] }] }, now);
  assert.ok(!('trainingDraft' in b.settings));
  assert.equal(b.days.length, 1);
  assert.equal(b.exercises.length, 1);
  assert.equal(b.workouts.length, 1);
});

test('Version-1-Datei wird gelesen, Training ist leer', () => {
  const v1 = { version: 1, exportedAt: 'x', products: data.products, meals: data.meals, weights: data.weights, settings: {} };
  const r = parseBackup(JSON.stringify(v1));
  assert.equal(r.ok, true);
  assert.deepEqual([r.data.days, r.data.exercises, r.data.workouts], [[], [], []]);
});

test('Version-2-Roundtrip bleibt gleich', () => {
  const full = { ...data, days: [{ dateKey: '2026-10-06', status: 'sick' }], exercises: [{ id: 1, name: 'Kniebeuge' }], workouts: [{ id: 1, dateKey: '2026-10-06', sets: [{ kg: 60, reps: 5 }] }] };
  const r = parseBackup(JSON.stringify(buildBackup(full, now)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.days, full.days);
  assert.deepEqual(r.data.exercises, full.exercises);
  assert.deepEqual(r.data.workouts, full.workouts);
});

test('ungültiger Tagesstatus, Einheit ohne sets, Übung ohne name -> Fehler', () => {
  const base = buildBackup(data, now);
  assert.equal(parseBackup(JSON.stringify({ ...base, days: [{ dateKey: '2026-10-06', status: 'x' }] })).ok, false);
  assert.equal(parseBackup(JSON.stringify({ ...base, workouts: [{ id: 1, dateKey: '2026-10-06' }] })).ok, false);
  assert.equal(parseBackup(JSON.stringify({ ...base, exercises: [{ id: 1 }] })).ok, false);
});

test('buildBackup: Etikettenfotos bleiben lokal und stehen nicht in der Sicherung', () => {
  const photo = new Uint8Array([1, 2, 3]);
  const d = { ...data, products: [{ id: 1, name: 'Kimbap', kcal: 200, labelPhoto: photo }, { id: 2, name: 'Riegel', kcal: 380 }] };
  const b = buildBackup(d, new Date(0));
  assert.deepEqual(b.products, [{ id: 1, name: 'Kimbap', kcal: 200 }, { id: 2, name: 'Riegel', kcal: 380 }]);
  assert.equal(d.products[0].labelPhoto, photo, 'Quelldaten bleiben unverändert');
});

test('buildBackup: Vitaldaten ohne Abgleichzeit, Gerätezustand von Health Connect bleibt draußen', () => {
  const d = { ...data, settings: { ...data.settings, health: { connected: true, written: ['2026-10-05'] } }, vitals: [{ dateKey: '2026-10-06', steps: 8412, syncedAt: 123 }] };
  const b = buildBackup(d, now);
  assert.deepEqual(b.vitals, [{ dateKey: '2026-10-06', steps: 8412 }]);
  assert.equal('health' in b.settings, false);
});

test('parseBackup: ältere Sicherung ohne Vitaldaten bleibt gültig', () => {
  const r = parseBackup(JSON.stringify(buildBackup(data, now)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.vitals, []);
  const withVitals = parseBackup(JSON.stringify({ ...buildBackup(data, now), vitals: [{ dateKey: '2026-10-06', steps: 1 }] }));
  assert.deepEqual(withVitals.data.vitals, [{ dateKey: '2026-10-06', steps: 1 }]);
});

test('parseBackup: ungültige Vitaldaten -> Fehler', () => {
  for (const vitals of [{}, [{ steps: 1 }], [null]]) {
    assert.equal(parseBackup(JSON.stringify({ ...buildBackup(data, now), vitals })).ok, false);
  }
});

test('replaceAll behält Health Connect (Gerätezustand) – im Code: kept.health', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/db.js', import.meta.url), 'utf8');
  assert.match(src, /kept\.health/);
});

// ---------- Aufgaben der Übersicht ----------
const task = { id: 1, title: 'Steuer', due: '2026-12-15', done: false, createdAt: 1 };

test('buildBackup nimmt tasks mit, ohne tasks sind es keine', () => {
  assert.equal(buildBackup({ ...data, tasks: [task] }, now).tasks.length, 1);
  assert.deepEqual(buildBackup(data, now).tasks, []);
});

test('parseBackup: alte Datei ohne tasks ergibt [], Roundtrip mit Aufgabe', () => {
  const { tasks, ...old } = buildBackup(data, now);
  assert.deepEqual(parseBackup(JSON.stringify(old)).data.tasks, []);
  assert.deepEqual(parseBackup(JSON.stringify(buildBackup({ ...data, tasks: [task] }, now))).data.tasks, [task]);
});

test('parseBackup: kaputte tasks werden mit Meldung abgelehnt', () => {
  for (const tasks of [{}, [{ done: false }], [{ title: 'a', done: 'ja' }], [{ title: 'a', done: false, due: 5 }], [null]]) {
    const r = parseBackup(JSON.stringify({ ...buildBackup(data, now), tasks }));
    assert.equal(r.ok, false);
    assert.ok(r.error.length > 0);
  }
});

test('dataFingerprint ändert sich mit einer Aufgabe', async () => {
  const { dataFingerprint } = await import('../src/online-backup.js');
  assert.notEqual(dataFingerprint(data), dataFingerprint({ ...data, tasks: [task] }));
});

test('Kalender-Auswahl bleibt Gerätezustand: nicht in der Datei, beim Einspielen behalten', async () => {
  const b = buildBackup({ ...data, settings: { ...data.settings, calendar: { connected: true, hidden: ['3'] } } }, now);
  assert.equal('calendar' in b.settings, false);
  const src = (await import('node:fs')).readFileSync(new URL('../src/db.js', import.meta.url), 'utf8');
  assert.match(src, /kept\.calendar/);
});

test('Aufgaben aus handbearbeiteter Sicherung: ungültiges Datum wird null, fehlendes createdAt wird 0', () => {
  const r = parseBackup(JSON.stringify(buildBackup({ ...data, tasks: [{ id: 1, title: 'a', done: false, due: 'morgen' }] }, now)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.tasks[0], { id: 1, title: 'a', done: false, due: null, createdAt: 0 });
});

test('Mail-Verbindung bleibt Gerätezustand: nicht in der Datei, beim Einspielen behalten', async () => {
  const b = buildBackup({ ...data, settings: { ...data.settings, mail: { connected: true } } }, now);
  assert.equal('mail' in b.settings, false);
  const src = (await import('node:fs')).readFileSync(new URL('../src/db.js', import.meta.url), 'utf8');
  assert.match(src, /kept\.mail/);
});
