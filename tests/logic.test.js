import test from 'node:test';
import assert from 'node:assert/strict';
import { scaleNutrition, dayTotals, checkPlausibility, localDateKey, gramText, nutrientsShort, nutrientsLong } from '../src/logic.js';

const per100 = { basis: 'per100g', servingGrams: null, kcal: 250, protein: 10, carbs: 30, fat: 8 };
const perServ = { basis: 'perServing', servingGrams: 50, kcal: 300, protein: 12, carbs: 40, fat: null };

test('per100g: 150 g -> 375 kcal, Makros proportional', () => {
  assert.deepEqual(scaleNutrition(per100, { unit: 'g', value: 150 }),
    { kcal: 375, protein: 15, carbs: 45, fat: 12, fiber: null, sugar: null });
});

test('perServing: 2 Portionen -> 600 kcal, null-Makro bleibt null', () => {
  assert.deepEqual(scaleNutrition(perServ, { unit: 'servings', value: 2 }),
    { kcal: 600, protein: 24, carbs: 80, fat: null, fiber: null, sugar: null });
});

test('perServing: 100 g bei servingGrams 50 -> 600 kcal', () => {
  assert.equal(scaleNutrition(perServ, { unit: 'g', value: 100 }).kcal, 600);
});

test('perServing in g ohne servingGrams -> NO_SERVING_GRAMS', () => {
  const p = { ...perServ, servingGrams: null };
  assert.deepEqual(scaleNutrition(p, { unit: 'g', value: 100 }), { error: 'NO_SERVING_GRAMS' });
});

test('per100g mit Portionen ohne servingGrams -> NO_SERVING_GRAMS', () => {
  assert.deepEqual(scaleNutrition(per100, { unit: 'servings', value: 1 }), { error: 'NO_SERVING_GRAMS' });
});

test('dayTotals zählt null als 0', () => {
  const t = dayTotals([
    { kcal: 100, protein: null, carbs: 10, fat: 2 },
    { kcal: 200, protein: 5, carbs: null, fat: null },
  ]);
  assert.deepEqual(t, { kcal: 300, protein: 5, carbs: 10, fat: 2, fiber: 0, sugar: 0 });
});

test('dayTotals leere Liste', () => {
  assert.deepEqual(dayTotals([]), { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0 });
});

test('Ballaststoffe und Zucker werden proportional umgerechnet', () => {
  const p = { ...per100, fiber: 3, sugar: 10 };
  const r = scaleNutrition(p, { unit: 'g', value: 150 });
  assert.equal(r.fiber, 4.5);
  assert.equal(r.sugar, 15);
});

test('Produkt ohne Ballaststoffe/Zucker ergibt null, nie NaN', () => {
  const r = scaleNutrition(per100, { unit: 'g', value: 150 });
  assert.equal(r.fiber, null);
  assert.equal(r.sugar, null);
});

test('dayTotals summiert Ballaststoffe und Zucker, null zählt als 0', () => {
  const t = dayTotals([{ kcal: 1, fiber: 1.5, sugar: null }, { kcal: 1, fiber: 2, sugar: 4 }, { kcal: 1 }]);
  assert.equal(t.fiber, 3.5);
  assert.equal(t.sugar, 4);
});

test('checkPlausibility: 950 kcal pro 100 g -> Warnung', () => {
  const w = checkPlausibility({ basis: 'per100g', kcal: 950, protein: 0, carbs: 0, fat: 105 });
  assert.ok(w.length >= 1);
});

test('checkPlausibility: Makros passen nicht zu kcal -> Warnung', () => {
  const w = checkPlausibility({ basis: 'perServing', kcal: 200, protein: 25, carbs: 25, fat: 22 });
  assert.equal(w.length, 1);
});

test('checkPlausibility: passende Werte -> leer', () => {
  assert.deepEqual(checkPlausibility({ basis: 'per100g', kcal: 250, protein: 10, carbs: 30, fat: 10 }), []);
});

test('checkPlausibility: fehlende Makros -> keine Makro-Warnung', () => {
  assert.deepEqual(checkPlausibility({ basis: 'per100g', kcal: 250, protein: null, carbs: 30, fat: 10 }), []);
});

test('localDateKey nutzt Ortszeit (Mitternacht)', () => {
  assert.equal(localDateKey(new Date(2026, 9, 6, 23, 50)), '2026-10-06');
  assert.equal(localDateKey(new Date(2026, 9, 7, 0, 10)), '2026-10-07');
});

test('gramText: Komma statt Punkt, "–" für unbekannt', () => {
  assert.equal(gramText(5.5), '5,5');
  assert.equal(gramText(34), '34');
  assert.equal(gramText(0), '0');
  assert.equal(gramText(null), '–');
  assert.equal(gramText(undefined), '–');
});

test('nutrientsShort und nutrientsLong: Ballaststoffe und Zucker nur, wenn bekannt', () => {
  const full = { protein: 5, carbs: 34, fat: 5.5, fiber: 1.2, sugar: 2 };
  assert.equal(nutrientsShort(full), 'P 5 · KH 34 · F 5,5 · Ballast. 1,2 · Zucker 2');
  assert.equal(nutrientsShort({ protein: null, carbs: 34, fat: 5.5 }), 'P – · KH 34 · F 5,5');
  assert.equal(nutrientsLong(full), 'Protein 5 g · Kohlenhydrate 34 g · Fett 5,5 g · Ballaststoffe 1,2 g · Zucker 2 g');
  assert.equal(nutrientsLong({ protein: 5, carbs: 34, fat: 5.5, fiber: null, sugar: null }), 'Protein 5 g · Kohlenhydrate 34 g · Fett 5,5 g');
});
