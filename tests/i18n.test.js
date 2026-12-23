import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickLanguage, pickLocale, translate, LANG, LOCALE, tr, decimal, dayMonth, fullDate, percent, clock, trExercise, trTitle } from '../src/i18n.js';

test('Sprache: Auswahl vor Handysprache, Deutsch bleibt Deutsch, alles andere wird Englisch', () => {
  assert.equal(pickLanguage({ choice: null, device: 'de-AT' }), 'de');
  assert.equal(pickLanguage({ choice: null, device: 'en-US' }), 'en');
  assert.equal(pickLanguage({ choice: null, device: 'fr-FR' }), 'en');
  assert.equal(pickLanguage({ choice: null, device: 'ko' }), 'en');
  assert.equal(pickLanguage({ choice: 'de', device: 'en-US' }), 'de');
  assert.equal(pickLanguage({ choice: 'en', device: 'de-DE' }), 'en');
  assert.equal(pickLanguage({ choice: 'xx', device: 'de-DE' }), 'de', 'unbekannte Auswahl zählt nicht');
  assert.equal(pickLanguage({ choice: null, device: undefined }), 'de', 'ohne Angabe wie bisher Deutsch');
});

test('Zahlen- und Datumsformat: englisches Handy behält seine Variante, sonst britisch', () => {
  assert.equal(pickLocale('de', 'en-US'), 'de-DE');
  assert.equal(pickLocale('en', 'en-US'), 'en-US');
  assert.equal(pickLocale('en', 'de-DE'), 'en-GB');
  assert.equal(pickLocale('en', 'fr-FR'), 'en-GB');
  assert.equal(pickLocale('en', undefined), 'en-GB');
});

test('ohne Browser (Tests) ist die Sprache Deutsch, egal worauf der Rechner steht', () => {
  assert.equal(LANG, 'de');
  assert.equal(LOCALE, 'de-DE');
});

test('Deutsch: Texte kommen unverändert zurück, auch mit eingesetzten Werten', () => {
  const n = 3;
  assert.equal(tr('Heute'), 'Heute');
  assert.equal(tr`Noch ${n} kcal, ${'viel'} Spaß`, 'Noch 3 kcal, viel Spaß');
  assert.equal(trExercise('Bankdrücken'), 'Bankdrücken');
  assert.equal(trTitle('Brust + Arme'), 'Brust + Arme');
  assert.equal(decimal(5.5), '5,5');
  assert.equal(dayMonth('2026-12-03'), '3.12.');
  assert.equal(fullDate('2026-12-03'), '03.12.2026');
  assert.equal(percent(36), '36 %');
  assert.equal(clock(new Date(2026, 11, 3, 7, 5)), '07:05');
});

test('Übersetzen: Reihenfolge der Werte darf sich ändern, Werte mit {1} im Text stören nicht', () => {
  const texts = { 'von {0} bis {1}': 'until {1} from {0}', 'Hallo {0}': 'Hello {0}' };
  assert.equal(translate(texts, 'von {0} bis {1}', ['A', 'B']), 'until B from A');
  assert.equal(translate(texts, 'von {0} bis {1}', ['{1}', '$&']), 'until $& from {1}');
  assert.equal(translate(texts, 'Hallo {0}', [undefined]), 'Hello undefined', 'wie bei normalen Vorlagen');
  assert.equal(translate(texts, 'Fehlt {0}', [7]), 'Fehlt 7', 'ohne Eintrag bleibt der deutsche Text');
  assert.equal(translate(texts, 'constructor', []), 'constructor', 'keine geerbten Eigenschaften');
});
