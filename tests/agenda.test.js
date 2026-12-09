import test from 'node:test';
import assert from 'node:assert/strict';
import { dayWindow, eventsForDay, eventTime, nextUp, untilText } from '../src/agenda.js';

const todayKey = '2026-12-09';
const at = (d, h, m = 0) => new Date(2026, 11, d, h, m).getTime(); // Ortszeit
const ev = (id, begin, end, extra = {}) => ({ id: String(id), title: `T${id}`, begin, end, allDay: false, calendarId: '1', ...extra });
const allDay = (id, fromDay, toDay, extra = {}) => ev(id, Date.UTC(2026, 11, fromDay), Date.UTC(2026, 11, toDay), { allDay: true, ...extra });
const ids = (list) => list.map((e) => e.id);

test('dayWindow: Vortag bis übernächster Tag (Ortszeit)', () => {
  assert.deepEqual(dayWindow(todayKey), { from: new Date(2026, 11, 8).getTime(), to: new Date(2026, 11, 11).getTime() });
});

test('eventsForDay: Ganztägig nach UTC-Tag, unabhängig von der Zeitzone', () => {
  const list = [allDay(1, 9, 10), allDay(2, 8, 9), allDay(3, 9, 11), allDay(4, 7, 10)];
  assert.deepEqual(ids(eventsForDay(list, todayKey)), ['1', '3', '4']);
});

test('eventsForDay: zeitgebunden, über Mitternacht, endet genau um 0:00', () => {
  const list = [ev(1, at(9, 14), at(9, 15)), ev(2, at(8, 22), at(9, 2)), ev(3, at(8, 20), at(9, 0)), ev(4, at(9, 23), at(10, 1)), ev(5, at(10, 0), at(10, 1))];
  assert.deepEqual(ids(eventsForDay(list, todayKey)), ['2', '1', '4']);
});

test('eventsForDay: ausgeblendete Kalender fehlen, Ganztägiges zuerst, dann nach Beginn', () => {
  const list = [ev(1, at(9, 14), at(9, 15)), ev(2, at(9, 9), at(9, 10)), allDay(3, 9, 10), ev(4, at(9, 8), at(9, 9), { calendarId: '2' })];
  assert.deepEqual(ids(eventsForDay(list, todayKey, ['2'])), ['3', '2', '1']);
});

test('eventTime: Uhrzeiten, bis, ab, ganztägig', () => {
  assert.equal(eventTime(ev(1, at(9, 14), at(9, 15, 30)), todayKey), '14:00–15:30');
  assert.equal(eventTime(ev(1, at(9, 8, 5), at(9, 9)), todayKey), '08:05–09:00');
  assert.equal(eventTime(ev(1, at(8, 22), at(9, 2)), todayKey), 'bis 02:00');
  assert.equal(eventTime(ev(1, at(9, 23), at(10, 1)), todayKey), 'ab 23:00');
  assert.equal(eventTime(ev(1, at(8, 10), at(10, 10)), todayKey), 'ganztägig');
  assert.equal(eventTime(allDay(1, 9, 10), todayKey), 'ganztägig');
});

test('eventTime: Termin über den ganzen Tag nach Uhr (0:00 bis 0:00) ist ganztägig', () => {
  assert.equal(eventTime(ev(1, at(9, 0), at(10, 0)), todayKey), 'ganztägig');
  assert.equal(eventTime(ev(1, at(8, 10), at(10, 0)), todayKey), 'ganztägig');
  assert.equal(eventTime(ev(1, at(9, 0), at(11, 0)), todayKey), 'ganztägig');
});

test('Android-Plugin liest nur Termine sichtbarer Kalender (wie die Auswahlliste)', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../android/app/src/main/java/app/kalorientracker/KalenderPlugin.java', import.meta.url), 'utf8');
  assert.match(src, /Instances\.VISIBLE \+ " = 1/);
});

test('Datenschutz: Kalenderrecht unter "Rechte ändern" erklärt', async () => {
  const html = (await import('node:fs')).readFileSync(new URL('../privacypolicy.html', import.meta.url), 'utf8');
  assert.match(html.split('Rechte ändern')[1] ?? '', /Kalender/);
});

test('untilText: Minuten, Stunden, gleich', () => {
  assert.equal(untilText(30 * 1000), 'gleich');
  assert.equal(untilText(40 * 60000), 'in 40 min');
  assert.equal(untilText(130 * 60000), 'in 2 Std. 10 min');
  assert.equal(untilText(120 * 60000), 'in 2 Std.');
});

test('nextUp: laufender Termin vor dem nächsten, der früher endende gewinnt', () => {
  const list = [ev(1, at(9, 13), at(9, 15)), ev(2, at(9, 12), at(9, 14)), ev(3, at(9, 16), at(9, 17))];
  assert.deepEqual(nextUp(list, at(9, 13, 20), todayKey), { kind: 'now', event: list[1], text: 'Jetzt: T2 · bis 14:00' });
});

test('nextUp: nächster Termin mit Abstand', () => {
  const list = [ev(1, at(9, 9), at(9, 10)), ev(3, at(9, 14), at(9, 15))];
  assert.deepEqual(nextUp(list, at(9, 13, 20), todayKey), { kind: 'next', event: list[1], text: '14:00 T3 · in 40 min' });
});

test('nextUp: ganztägige und den ganzen Tag überdeckende zählen nicht, alles vorbei: null', () => {
  assert.equal(nextUp([allDay(1, 9, 10), ev(2, at(8, 10), at(10, 10)), ev(3, at(9, 8), at(9, 9))], at(9, 13), todayKey), null);
});

test('nextUp: läuft über Mitternacht hinaus: ohne Endzeit', () => {
  const e = ev(1, at(9, 22), at(10, 1));
  assert.equal(nextUp([e], at(9, 23), todayKey).text, 'Jetzt: T1');
});

test('Termin ohne Dauer: gehört zum Tag seines Beginns, zeigt nur die Uhrzeit', () => {
  const zero = ev(1, at(9, 0), at(9, 0));
  assert.deepEqual(eventsForDay([zero], todayKey).map((e) => e.id), ['1']);
  assert.deepEqual(eventsForDay([ev(2, at(10, 0), at(10, 0))], todayKey), []);
  assert.equal(eventTime(ev(3, at(9, 14), at(9, 14)), todayKey), '14:00');
});
