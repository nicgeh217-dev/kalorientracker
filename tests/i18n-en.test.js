import { test } from 'node:test';
import assert from 'node:assert/strict';

globalThis.__sprache = { choice: 'en', device: 'en-US' };
const { LANG, LOCALE, tr, decimal, dayMonth, fullDate, percent, clock, trExercise, trTitle } = await import('../src/i18n.js');

test('Englisch: Texte, Übungen und Trainingstitel', () => {
  assert.equal(LANG, 'en');
  assert.equal(LOCALE, 'en-US');
  assert.equal(tr('Heute'), 'Today');
  assert.equal(trExercise('Bankdrücken'), 'Bench Press');
  assert.equal(trExercise('Meine Übung'), 'Meine Übung', 'eigene Übungen bleiben');
  assert.equal(trExercise('Heute'), 'Heute', 'eine Übung namens "Heute" ist kein Menütext');
  assert.equal(trTitle('Brust + Rücken'), 'Chest + Back');
  assert.equal(trTitle('Laufen'), 'Running');
  assert.equal(trTitle('Heute'), 'Heute');
});

test('Englisch: Zahlen, Datum und Uhrzeit', () => {
  assert.equal(decimal(5.5), '5.5');
  assert.equal(decimal(null), 'null');
  assert.equal(dayMonth('2026-12-03'), '12/3');
  assert.equal(fullDate('2026-12-03'), '12/3/2026');
  assert.equal(percent(36), '36%');
  assert.match(clock(new Date(2026, 11, 3, 19, 5)), /^7:05\sPM$/);
});
