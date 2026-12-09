import test from 'node:test';
import assert from 'node:assert/strict';
import { bodySummary, startViewOf, showTomorrow, dueTomorrow, weekLook, nextRedrawAt } from '../src/dashboard-data.js';

const todayKey = '2026-12-09';

test('bodySummary: Kalorien, Ziel als Zahl', () => {
  const meals = [{ kcal: 400 }, { kcal: 650 }];
  assert.equal(bodySummary({ meals, goal: '2100', workouts: [], todayKey }).kcal, 1050);
  assert.equal(bodySummary({ meals, goal: '2100', workouts: [], todayKey }).goal, 2100);
  for (const goal of ['', 0, undefined]) assert.equal(bodySummary({ meals, goal, workouts: [], todayKey }).goal, null);
});

test('bodySummary: Training heute, App-Einheit gewinnt bei Überschneidung mit der Fitbit', () => {
  const workouts = [
    { dateKey: '2026-12-09', title: 'Brust', sets: [{}], startedAt: Date.parse('2026-12-09T08:00:00Z'), durationMin: 60 },
    { dateKey: '2026-12-08', title: 'Beine', sets: [{}] },
    { dateKey: '2026-12-09', title: 'Leer', sets: [] },
  ];
  const vitalsDay = { workouts: [
    { title: 'Krafttraining', start: '2026-12-09T08:10:00Z', end: '2026-12-09T08:50:00Z' },
    { title: 'Laufen', start: '2026-12-09T17:00:00Z', end: '2026-12-09T17:30:00Z' },
  ] };
  assert.deepEqual(bodySummary({ meals: [], goal: null, workouts, vitalsDay, todayKey }).training, ['Brust', 'Laufen']);
});

test('bodySummary: ohne Daten', () => {
  assert.deepEqual(bodySummary({ meals: [], goal: null, workouts: [], vitalsDay: undefined, todayKey }), { kcal: 0, goal: null, training: [] });
});

test('startViewOf: in der App Übersicht, außer "Heute" ist gewählt', () => {
  for (const s of [undefined, {}, { startView: 'dashboard' }, { startView: 'unsinn' }]) assert.equal(startViewOf(s, true), 'dashboard');
  assert.equal(startViewOf({ startView: 'today' }, true), 'today');
});

test('startViewOf: im Browser immer Heute', () => {
  assert.equal(startViewOf({ startView: 'dashboard' }, false), 'today');
  assert.equal(startViewOf(undefined, false), 'today');
});

test('startViewOf: solange die Willkommenskarte gebraucht wird, startet die App auf Heute', () => {
  assert.equal(startViewOf({}, true, true), 'today');
  assert.equal(startViewOf({}, true, false), 'dashboard');
});

test('Leiste: versteckter Eintrag bleibt auch gegen #nav button[data-view]{display:grid} versteckt', async () => {
  const css = (await import('node:fs')).readFileSync(new URL('../styles-app.css', import.meta.url), 'utf8');
  assert.match(css, /#nav button\[data-view\]\[hidden\]\s*\{\s*display:\s*none/);
});

test('showTomorrow: ab 18 Uhr Ortszeit', () => {
  assert.equal(showTomorrow(new Date(2026, 11, 9, 17, 59)), false);
  assert.equal(showTomorrow(new Date(2026, 11, 9, 18, 0)), true);
});

test('dueTomorrow: nur offene mit Datum morgen', () => {
  const t = [{ id: 1, title: 'a', due: '2026-12-10', done: false, createdAt: 2 }, { id: 2, title: 'b', due: '2026-12-10', done: true, createdAt: 1 },
    { id: 3, title: 'c', due: '2026-12-09', done: false, createdAt: 1 }, { id: 4, title: 'd', due: '2026-12-10', done: false, createdAt: 1 }];
  assert.deepEqual(dueTomorrow(t, '2026-12-09').map((x) => x.id), [4, 1]);
});

test('weekLook: Schnitt nur über Tage mit Essen, heute zählt nicht, Trainingstage ohne Doppelte, Schlaf nur wenn an', () => {
  const meals = [{ dateKey: '2026-12-08', kcal: 2000 }, { dateKey: '2026-12-06', kcal: 1800 }, { dateKey: '2026-12-09', kcal: 9999 }];
  const workouts = [{ dateKey: '2026-12-08', title: 'Push', sets: [{}], startedAt: new Date(2026, 11, 8, 18).getTime(), durationMin: 60 }];
  const vitals = [
    { dateKey: '2026-12-08', sleepMin: 420, workouts: [{ title: 'Krafttraining', start: new Date(2026, 11, 8, 18, 5).toISOString(), end: new Date(2026, 11, 8, 18, 55).toISOString() }] },
    { dateKey: '2026-12-07', sleepMin: 440, workouts: [{ title: 'Laufen', start: new Date(2026, 11, 7, 7).toISOString(), end: new Date(2026, 11, 7, 8).toISOString() }] },
  ];
  assert.deepEqual(weekLook({ meals, goal: 2000, workouts, vitals, todayKey: '2026-12-09', sleepOn: true }), { avgKcal: 1900, goal: 2000, trainDays: 2, avgSleepMin: 430 });
  assert.equal(weekLook({ meals, goal: 0, workouts, vitals, todayKey: '2026-12-09', sleepOn: false }).avgSleepMin, null);
  assert.equal(weekLook({ meals, goal: 0, workouts, vitals, todayKey: '2026-12-09', sleepOn: false }).goal, null);
});

test('weekLook: leere Woche ergibt null', () => {
  assert.equal(weekLook({ meals: [], goal: 2000, workouts: [], vitals: [], todayKey: '2026-12-09', sleepOn: true }), null);
});

test('nextRedrawAt: nächste Grenze aus Terminende, Terminbeginn, 18 Uhr und Mitternacht', () => {
  const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime();
  const ev = (b, e, extra = {}) => ({ id: '1', title: 'T', begin: b, end: e, allDay: false, calendarId: '1', ...extra });
  const key = '2026-12-09';
  assert.equal(nextRedrawAt([ev(at(9, 13), at(9, 15)), ev(at(9, 14), at(9, 16))], at(9, 13, 20), key), at(9, 14));
  assert.equal(nextRedrawAt([ev(at(9, 13), at(9, 15))], at(9, 14), key), at(9, 15));
  assert.equal(nextRedrawAt([ev(at(9, 9), at(9, 10))], at(9, 16), key), at(9, 18));
  assert.equal(nextRedrawAt([ev(at(8, 10), at(10, 10))], at(9, 19), key), new Date(2026, 11, 10, 0, 0, 1).getTime());
  assert.equal(nextRedrawAt([{ ...ev(Date.UTC(2026, 11, 9), Date.UTC(2026, 11, 10)), allDay: true }], at(9, 19), key), new Date(2026, 11, 10, 0, 0, 1).getTime());
});

test('startViewOf: Tipp aufs Übersicht-Widget öffnet die Übersicht, auch wenn "Heute" eingestellt ist', () => {
  assert.equal(startViewOf({ startView: 'today' }, true, false, true), 'dashboard');
  assert.equal(startViewOf({}, true, true, true), 'dashboard');
  assert.equal(startViewOf({ startView: 'today' }, true, false, false), 'today');
});
