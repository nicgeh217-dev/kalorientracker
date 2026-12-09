import test from 'node:test';
import assert from 'node:assert/strict';
import { mailRows, mailTime } from '../src/mail.js';

const NOW = new Date(2026, 11, 9, 12, 0).getTime();
const at = (d, h, m) => new Date(2026, 11, d, h, m).getTime();
const n = (key, when, extra = {}) => ({ key, title: `Absender ${key}`, text: `Betreff ${key}`, bigText: null, when, summary: false, ...extra });

test('mailRows: Gruppen-Zusammenfassung fällt weg', () => {
  const r = mailRows([n('a', at(9, 8, 0)), n('g', at(9, 9, 0), { summary: true, title: 'max@x', text: '2 neue Nachrichten' })], NOW);
  assert.deepEqual(r.rows.map((x) => x.key), ['a']);
});

test('mailRows: Betreff ist die erste nicht leere Zeile, bigText wenn text leer', () => {
  assert.equal(mailRows([n('a', at(9, 8, 0), { text: '\nRechnung März\nHallo' })], NOW).rows[0].subject, 'Rechnung März');
  assert.equal(mailRows([n('a', at(9, 8, 0), { text: '', bigText: 'Termin morgen\nText' })], NOW).rows[0].subject, 'Termin morgen');
});

test('mailRows: ohne Betreff und ohne Absender', () => {
  const r = mailRows([n('a', at(9, 8, 0), { text: null, bigText: '  ', title: '' })], NOW).rows[0];
  assert.equal(r.subject, '(kein Betreff)');
  assert.equal(r.from, '(unbekannt)');
});

test('mailRows: neueste zuerst, höchstens 5, Rest in more', () => {
  const r = mailRows([1, 2, 3, 4, 5, 6, 7].map((h) => n(`k${h}`, at(9, h, 0))), NOW);
  assert.deepEqual(r.rows.map((x) => x.key), ['k7', 'k6', 'k5', 'k4', 'k3']);
  assert.equal(r.more, 2);
});

test('mailRows: gleicher Schlüssel nur einmal, leere Eingabe', () => {
  assert.equal(mailRows([n('a', at(9, 8, 0)), n('a', at(9, 8, 0))], NOW).rows.length, 1);
  assert.deepEqual(mailRows(null, NOW), { rows: [], more: 0 });
});

test('mailTime: heute Uhrzeit, gestern, sonst Datum', () => {
  assert.equal(mailTime(at(9, 8, 14), NOW), '08:14');
  assert.equal(mailTime(at(8, 23, 0), NOW), 'gestern');
  assert.equal(mailTime(at(7, 10, 0), NOW), '7.12.');
});

test('mailRows: Zeit steht an der Zeile', () => {
  assert.equal(mailRows([n('a', at(9, 8, 14))], NOW).rows[0].time, '08:14');
});

test('mailView: was Einstellungen und Übersicht aus Zustand und Verbindung machen', async () => {
  const { mailView } = await import('../src/mail.js');
  assert.equal(mailView('off', true), 'hidden');
  assert.equal(mailView('noaccess', false), 'connect');
  assert.equal(mailView('ready', false), 'connect');
  assert.equal(mailView('noaccess', true), 'noaccess');
  assert.equal(mailView('waiting', true), 'waiting');
  assert.equal(mailView('nogmail', true), 'nogmail');
  assert.equal(mailView('ready', true), 'connected');
});

test('mailRows: laufende Gmail-Meldungen und andere Kategorien als E-Mail fallen weg', () => {
  const r = mailRows([
    n('a', at(9, 8, 0), { category: 'email' }),
    n('b', at(9, 8, 5)),
    n('send', at(9, 9, 0), { ongoing: true, title: 'Gmail', text: 'Nachricht wird gesendet' }),
    n('err', at(9, 9, 5), { category: 'err', title: 'Gmail', text: 'Senden fehlgeschlagen' }),
  ], NOW);
  assert.deepEqual(r.rows.map((x) => x.key), ['b', 'a']);
});
