import test from 'node:test';
import assert from 'node:assert/strict';
import { makeTask, sortOpen, deadlinesSoon, visibleOpen, dueLabel, doneRecent, expiredDoneIds, NOTE_MAX, deadlineSummary } from '../src/tasks.js';

const TODAY = '2026-12-09'; // Mittwoch
const T = (id, due, extra = {}) => ({ id, title: `t${id}`, due, done: false, createdAt: id, ...extra });
const ids = (list) => list.map((t) => t.id);

test('makeTask: trimmt, kürzt auf 200, lehnt leeren Titel ab', () => {
  assert.equal(makeTask({ title: '   ' }, 1), null);
  assert.deepEqual(makeTask({ title: ' Steuer ' }, 5), { title: 'Steuer', due: null, done: false, createdAt: 5 });
  assert.equal(makeTask({ title: 'x'.repeat(250) }, 1).title.length, 200);
  assert.equal(makeTask({ title: 'a', due: '9.12.' }, 1).due, null);
  assert.equal(makeTask({ title: 'a', due: '2026-12-09' }, 1).due, '2026-12-09');
  assert.ok(!('note' in makeTask({ title: 'a', note: '  ' }, 1)));
  assert.equal(makeTask({ title: 'a', note: ' a ' }, 1).note, 'a');
});

test('sortOpen: Datum aufsteigend, überfällig zuerst, ohne Datum zuletzt, Erledigte raus', () => {
  const list = [T(1, null), T(2, '2026-12-12'), T(3, '2026-12-08'), T(4, '2026-12-09'), T(5, '2026-12-09'), T(6, null, { done: true })];
  assert.deepEqual(ids(sortOpen(list, TODAY)), [3, 4, 5, 2, 1]);
});

test('deadlinesSoon: heute bis heute+6, ohne Überfälliges und ohne Datum', () => {
  const list = [T(1, '2026-12-08'), T(2, '2026-12-09'), T(3, '2026-12-15'), T(4, '2026-12-16'), T(5, null)];
  assert.deepEqual(ids(deadlinesSoon(list, TODAY)), [2, 3]);
});

test('visibleOpen: höchstens fünf, Rest gezählt', () => {
  const seven = [1, 2, 3, 4, 5, 6, 7].map((i) => T(i, null));
  const r = visibleOpen(seven, TODAY);
  assert.equal(r.shown.length, 5);
  assert.equal(r.more, 2);
  assert.equal(visibleOpen(seven.slice(0, 3), TODAY).more, 0);
});

test('dueLabel: überfällig, heute, morgen, Wochentag, Datum', () => {
  assert.equal(dueLabel('2026-12-08', TODAY), 'überfällig');
  assert.equal(dueLabel('2026-12-09', TODAY), 'heute');
  assert.equal(dueLabel('2026-12-10', TODAY), 'morgen');
  assert.equal(dueLabel('2026-12-11', TODAY), 'Freitag');
  assert.equal(dueLabel('2026-12-15', TODAY), 'Dienstag');
  assert.equal(dueLabel('2026-12-16', TODAY), '16.12.');
});

test('doneRecent: neueste zuerst, Offene fehlen', () => {
  const list = [T(1, null, { done: true, doneAt: 10 }), T(2, null, { done: true, doneAt: 30 }), T(3, null, { done: true, doneAt: 20 }), T(4, null)];
  assert.deepEqual(ids(doneRecent(list)), [2, 3, 1]);
});

test('expiredDoneIds: nur erledigte mit doneAt älter als 30 Tage', () => {
  const now = Date.UTC(2026, 11, 9);
  const day = 86400000;
  const list = [
    T(1, null, { done: true, doneAt: now - 31 * day }),
    T(2, null, { done: true, doneAt: now - 29 * day }),
    T(3, null, { done: true }),
    T(4, null, { createdAt: 0 }),
  ];
  assert.deepEqual(expiredDoneIds(list, now), [1]);
});

test('makeTask: Notiz auf 2000 Zeichen gekürzt', () => {
  assert.equal(NOTE_MAX, 2000);
  assert.equal(makeTask({ title: 'a', note: 'x'.repeat(2500) }, 1).note.length, NOTE_MAX);
});

test('deadlineSummary: offen, bis einschließlich Tag, Überfälliges zählt, erster nach sortOpen', () => {
  const t = [
    { id: 1, title: 'später', due: '2026-12-12', done: false, createdAt: 1 },
    { id: 2, title: 'heute', due: '2026-12-09', done: false, createdAt: 2 },
    { id: 3, title: 'alt', due: '2026-12-01', done: false, createdAt: 3 },
    { id: 4, title: 'erledigt', due: '2026-12-09', done: true, createdAt: 4 },
    { id: 5, title: 'ohne', due: null, done: false, createdAt: 5 },
  ];
  assert.deepEqual(deadlineSummary(t, '2026-12-09'), { count: 2, first: 'alt' });
  assert.deepEqual(deadlineSummary(t, '2026-12-12'), { count: 3, first: 'alt' });
  assert.deepEqual(deadlineSummary([], '2026-12-09'), { count: 0, first: '' });
});
