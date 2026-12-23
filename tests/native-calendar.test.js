import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { calendarClient } from '../src/native-calendar.js';

const fakeCap = (answers = {}) => {
  const calls = [];
  return {
    calls,
    cap: {
      isNativePlatform: () => true,
      nativePromise: async (plugin, method, options) => {
        calls.push([plugin, method, options]);
        const a = answers[method];
        if (a instanceof Error) throw a;
        return a ?? {};
      },
    },
  };
};

test('calendarClient: im Browser nichts aufrufen, leere Antworten', async () => {
  let called = false;
  const c = calendarClient({ cap: { isNativePlatform: () => false, nativePromise: async () => { called = true; return {}; } } });
  assert.equal(c.available(), false);
  assert.equal(await c.permission(), 'denied');
  assert.deepEqual(await c.calendars(), []);
  assert.equal(await c.events(1, 2), null);
  assert.equal(called, false);
  assert.equal(calendarClient({ cap: undefined }).available(), false);
});

test('calendarClient: events ruft listEvents und macht IDs zu Text', async () => {
  const f = fakeCap({ listEvents: { events: [{ id: 7, title: 'Zahnarzt', begin: 1, end: 2, allDay: false, calendarId: 3 }] } });
  const list = await calendarClient({ cap: f.cap }).events(1, 2);
  assert.deepEqual(f.calls, [['Kalender', 'listEvents', { from: 1, to: 2 }]]);
  assert.deepEqual(list, [{ id: '7', title: 'Zahnarzt', begin: 1, end: 2, allDay: false, calendarId: '3' }]);
});

test('calendarClient: calendars mit Text-IDs', async () => {
  const f = fakeCap({ listCalendars: { calendars: [{ id: 3, name: 'Privat', account: 'konto', color: '#336699' }] } });
  assert.deepEqual(await calendarClient({ cap: f.cap }).calendars(), [{ id: '3', name: 'Privat', account: 'konto', color: '#336699' }]);
});

test('calendarClient: Recht abfragen und anfragen', async () => {
  const f = fakeCap({ checkPermissions: { calendar: 'granted' }, requestPermissions: { calendar: 'granted' } });
  const c = calendarClient({ cap: f.cap });
  assert.equal(await c.permission(), 'granted');
  assert.equal(await c.requestPermission(), 'granted');
  assert.deepEqual(f.calls.at(-1), ['Kalender', 'requestPermissions', { permissions: ['calendar'] }]);
});

test('calendarClient: Fehler des Plugins werfen nie', async () => {
  const boom = new Error('kaputt');
  const c = calendarClient({ cap: fakeCap({ listEvents: boom, listCalendars: boom, checkPermissions: boom, requestPermissions: boom }).cap });
  assert.equal(await c.events(1, 2), null);
  assert.deepEqual(await c.calendars(), []);
  assert.equal(await c.permission(), 'prompt');
  assert.equal(await c.requestPermission(), 'denied');
});

test('Termin ohne Titel: den Ersatztext schreibt die App, nicht das Plugin', async () => {
  const cap = { isNativePlatform: () => true, nativePromise: async () => ({ events: [{ id: 1, title: '', begin: 1, end: 2, allDay: false, calendarId: 1 }] }) };
  assert.equal((await calendarClient({ cap }).events(0, 9))[0].title, '(ohne Titel)');
  const java = fs.readFileSync('android/app/src/main/java/app/kalorientracker/KalenderPlugin.java', 'utf8');
  assert.doesNotMatch(java, /"\(ohne Titel\)"/);
});
