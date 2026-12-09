import test from 'node:test';
import assert from 'node:assert/strict';
import { daySeries, rollingMean, axisTicks, CHART_KIND, sleepStack, pickText, weekMean } from '../src/vitals-chart.js';

const hr = (d) => d.restingHr;

test('daySeries: genau n Kalendertage, älteste zuerst, fehlende Tage null', () => {
  const vitals = [{ dateKey: '2026-12-09', restingHr: 60 }, { dateKey: '2026-12-07', restingHr: 58 }, { dateKey: '2026-12-01', restingHr: 99 }];
  assert.deepEqual(daySeries(vitals, hr, '2026-12-09', 3), [
    { dateKey: '2026-12-07', value: 58 }, { dateKey: '2026-12-08', value: null }, { dateKey: '2026-12-09', value: 60 }]);
});

test('daySeries: über die Zeitumstellung jeder Tag genau einmal', () => {
  const keys = daySeries([], hr, '2026-03-31', 4).map((p) => p.dateKey);
  assert.deepEqual(keys, ['2026-03-28', '2026-03-29', '2026-03-30', '2026-03-31']);
});

test('rollingMean: Mittel der vorhandenen Werte im Fenster, null unter 3 Werten', () => {
  const s = [10, null, 20, 30, null, null, null, null, 40].map((value) => ({ value }));
  const m = rollingMean(s, 3, 2);
  assert.deepEqual(m, [null, null, 15, 25, 25, null, null, null, null]);
  assert.deepEqual(rollingMean([{ value: 1 }, { value: 2 }]), [null, null]);
});

test('axisTicks: runde Werte, die den Bereich einschließen', () => {
  const t = axisTicks(52, 67);
  assert.equal(t.length, 3);
  assert.ok(t[0] <= 52 && t.at(-1) >= 67);
  assert.ok(t.every((v) => Number.isInteger(v / 5)));
});

test('axisTicks: gleiche Werte geben trotzdem verschiedene Achsenwerte', () => {
  const t = axisTicks(96, 96);
  assert.ok(new Set(t).size >= 2);
  assert.ok(t[0] <= 96 && t.at(-1) >= 96);
  assert.ok(axisTicks(0, 0).every((v) => v >= 0));
});

test('axisTicks: kleine Zahlen (Stunden, km) mit Kommastellen', () => {
  const t = axisTicks(5.2, 7.9);
  assert.ok(t[0] <= 5.2 && t.at(-1) >= 7.9);
  assert.ok(t.length >= 2 && t.length <= 4);
});

test('CHART_KIND: Säulen für Mengen, Punkte für Herzwerte, Schlaf gestapelt', () => {
  assert.equal(CHART_KIND.steps, 'bars');
  assert.equal(CHART_KIND.kcal, 'bars');
  assert.equal(CHART_KIND.restingHr, 'dots');
  assert.equal(CHART_KIND.spo2, 'dots');
  assert.equal(CHART_KIND.sleep, 'sleep');
});

test('sleepStack: Phasen in fester Reihenfolge, null ohne Phasen', () => {
  assert.deepEqual(sleepStack({ sleepMin: 400, sleepLight: 200, sleepDeep: 80, sleepAwake: 20, sleepRem: 100 }).map((p) => p.key), ['deep', 'rem', 'light', 'awake']);
  assert.equal(sleepStack({ sleepMin: 400 }), null);
});

test('pickText: Wochentag, Datum und Wert', () => {
  assert.equal(pickText('2026-12-08', 61, (v) => `${v} bpm`), 'Di, 8.12.: 61 bpm');
  assert.equal(pickText('2026-12-08', null, (v) => `${v} bpm`), 'Di, 8.12.: kein Wert');
});

test('weekMean: Mittel der 7 Tage vor heute, null unter 3 Werten', () => {
  const vitals = [['2026-12-09', 90], ['2026-12-08', 60], ['2026-12-05', 62], ['2026-12-02', 58], ['2026-12-01', 99]].map(([dateKey, restingHr]) => ({ dateKey, restingHr }));
  assert.equal(weekMean(vitals, hr, '2026-12-09'), 60);
  assert.equal(weekMean(vitals.slice(0, 3), hr, '2026-12-09'), null);
});

test('axisTicks: mit Obergrenze (Sauerstoff) nie über 100', () => {
  for (const [lo, hi] of [[90.24, 101.76], [93, 100.5], [96, 96]]) {
    const t = axisTicks(lo, hi, 3, 100);
    assert.ok(t.every((v) => v <= 100), String(t));
    assert.ok(new Set(t).size >= 2);
  }
});

test('meanStat: Punkte nehmen den letzten Wert der Linie, sonst die 7 Tage davor, mit passendem Namen', async () => {
  const { meanStat } = await import('../src/vitals-chart.js');
  const vitals = [['2026-12-09', 90], ['2026-12-08', 60], ['2026-12-05', 62], ['2026-12-02', 58]].map(([dateKey, restingHr]) => ({ dateKey, restingHr }));
  assert.deepEqual(meanStat({ mean: [null, 61, 67.5], vitals, value: hr, dateKey: '2026-12-09' }), { value: 67.5, label: 'Ø 7 Tage' });
  assert.deepEqual(meanStat({ mean: null, vitals, value: hr, dateKey: '2026-12-09' }), { value: 60, label: 'Ø vorige 7 Tage' });
  assert.equal(meanStat({ mean: [null, null], vitals: [], value: hr, dateKey: '2026-12-09' }), null);
});
