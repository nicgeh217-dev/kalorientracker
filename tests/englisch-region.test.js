import { test } from 'node:test';
import assert from 'node:assert/strict';

// Englisches Handy mit Region Deutschland: Android meldet "en-DE". Intl schreibt dort "2.412", das läse sich auf Englisch wie 2,4.
globalThis.__sprache = { choice: null, device: 'en-DE' };
const [i18n, metrics, insights] = await Promise.all(['i18n', 'health-metrics', 'insights'].map((f) => import(`../src/${f}.js`)));

test('Zahlen immer mit englischem Punkt und Komma, Datum und Uhrzeit nach der Region', () => {
  assert.equal(i18n.LOCALE, 'en-DE');
  assert.equal(i18n.numberText(12345), '12,345');
  assert.equal(i18n.numberText(5.5, { minimumFractionDigits: 1 }), '5.5');
  assert.equal(metrics.METRICS.find((m) => m.id === 'steps').text({ steps: 12345 }), '12,345 steps');
  assert.equal(i18n.dayMonth('2026-12-23').startsWith('23'), true, 'Tag zuerst, wie in der Region üblich');
  assert.match(i18n.clock(new Date(2026, 11, 3, 19, 5)), /^19:05$/);
});

test('Sätze ohne Gemini lassen sich mit den eigenen Regeln wieder lesen', () => {
  const f = { id: 'x', text: 'Calories', unit: 'kcal', a: { label: 'on training days', mean: 2412, n: 8 }, b: { label: 'on rest days', mean: 2101, n: 9 }, diff: 311, pct: 14, thresholds: [] };
  const [line] = insights.fallbackSentences([f]);
  assert.match(line, /2,412 kcal/);
  assert.equal(insights.checkHint(line, insights.allowedNumbers([f])), true);
});
