import test from 'node:test';
import assert from 'node:assert/strict';
import { bodySummary, startViewOf } from '../src/dashboard-data.js';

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
