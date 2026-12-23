import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toRow, popularity, buildLines } from '../scripts/build-products.mjs';
import { parseProductDb, findInDb } from '../src/product-db.js';
import { normalizeBarcode } from '../src/barcode.js';

const raw = (extra = {}, n = {}) => ({
  code: '4000417025005', brands: 'Ritter Sport', lang: 'de', unique_scans_n: 50, serving_quantity: '16.7', product_quantity: '100',
  names: [{ lang: 'main', text: 'Marzipan' }, { lang: 'de', text: 'Marzipan' }], popularity: ['top-5000-de-scans-2025'],
  nutriments: Object.entries({ 'energy-kcal': 494, energy: 2067, proteins: 7, carbohydrates: 52, fat: 27, fiber: 5, sugars: 50, ...n })
    .filter(([, g]) => g != null).map(([name, g]) => ({ name, g })),
  ...extra,
});

test('toRow: ein gutes Produkt wird zu einer Zeile, die die App lesen kann', () => {
  const db = parseProductDb(toRow(raw()));
  assert.deepEqual(findInDb(db, '4000417025005'), {
    code: '4000417025005', name: 'Ritter Sport Marzipan', basis: 'per100g', servingGrams: 16.7, kcal: 494, protein: 7, carbs: 52, fat: 27, fiber: 5, sugar: 50,
  });
});

test('toRow: der deutsche Name hat Vorrang, sonst der Hauptname', () => {
  assert.match(toRow(raw({ names: [{ lang: 'main', text: 'Marzipane' }, { lang: 'de', text: 'Marzipan' }] })), /\tRitter Sport Marzipan\t/);
  assert.match(toRow(raw({ names: [{ lang: 'main', text: 'Marzipane' }, { lang: 'de', text: ' ' }] })), /\tRitter Sport Marzipane\t/);
});

test('toRow: ohne kcal wird aus kJ gerechnet, Kommazahlen werden gerundet', () => {
  const c = toRow(raw({}, { 'energy-kcal': null, proteins: 7.0399999618 })).split('\t');
  assert.equal(c[2], '494');
  assert.equal(c[3], '7');
});

test('toRow: unbrauchbare Produkte fallen weg', () => {
  assert.equal(toRow(raw({ code: '4000417025006' })), null, 'falsche Prüfziffer');
  assert.equal(toRow(raw({ code: '2000417025007' })), null, 'Preis im Strichcode');
  assert.equal(toRow(raw({ names: [] })), null, 'kein Name');
  assert.equal(toRow(raw({}, { fat: null })), null, 'Fett fehlt');
  assert.equal(toRow(raw({}, { 'energy-kcal': null, energy: null })), null, 'keine Energie');
  assert.equal(toRow(raw({}, { proteins: -1 })), null, 'negativ');
  assert.equal(toRow(raw({}, { carbohydrates: 90 })), null, 'zusammen über 100 g');
  assert.equal(toRow(raw({}, { 'energy-kcal': 2067 })), null, 'kJ als kcal eingetragen');
  assert.equal(toRow(raw({}, { 'energy-kcal': 200 })), null, 'Kalorien passen nicht zu den Nährwerten');
  assert.equal(toRow(raw({}, { sugars: 80 })), null, 'mehr Zucker als Kohlenhydrate');
});

test('toRow: Getränke ohne Kalorien, Alkohol und Zuckeraustauschstoffe bleiben drin', () => {
  const zero = { 'energy-kcal': 0, energy: 1, proteins: 0, carbohydrates: 0, fat: 0, fiber: 0, sugars: 0 };
  assert.ok(toRow(raw({}, zero)));
  assert.ok(toRow(raw({}, { ...zero, 'energy-kcal': 42, proteins: 0.5, carbohydrates: 3, alcohol: 5 })), 'Bier, Alkohol in Vol.-%');
  assert.ok(toRow(raw({}, { ...zero, 'energy-kcal': 240, carbohydrates: 98, polyols: 98 })), 'zuckerfreie Bonbons');
});

test('toRow: ein winziger negativer Alkoholwert (automatisch geschätzt) schadet nicht', () => {
  assert.ok(toRow(raw({}, { alcohol: -0.0063 })));
});

test('toRow: eine unsinnige Portionsgröße bleibt leer', () => {
  assert.equal(toRow(raw({ serving_quantity: '0', product_quantity: null })).split('\t')[8], '');
  assert.equal(toRow(raw({ serving_quantity: '99999', product_quantity: null })).split('\t')[8], '');
});

test('popularity: kleinere Rangstufe in Deutschland zuerst, ohne Angabe zuletzt', () => {
  assert.equal(popularity(raw()), 5000);
  assert.equal(popularity(raw({ popularity: ['top-country-de-scans-2025', 'top-50000-de-scans-2024', 'top-1000-de-scans-2025'] })), 1000);
  assert.equal(popularity(raw({ popularity: ['top-10-de-scans-2019', 'top-10000-de-scans-2025'] })), 10000, 'alte Jahre zählen nur ohne neuere');
  assert.equal(popularity(raw({ popularity: null })), Infinity);
});

test('buildLines: sortiert nach Beliebtheit, begrenzt, keine doppelten Strichcodes', () => {
  const a = raw({ code: '4001686301265', popularity: ['top-50000-de-scans-2025'], unique_scans_n: 900 });
  const b = raw({ popularity: ['top-1000-de-scans-2025'], unique_scans_n: 5 });
  const c = raw({ code: '20267605', popularity: null, unique_scans_n: 9999 });
  assert.deepEqual(buildLines([a, b, c, { ...b }], 10).map((l) => l.split('\t')[0]), ['4000417025005', '4001686301265', '20267605']);
  assert.equal(buildLines([a, b, c], 2).length, 2);
});

const FILE = 'data/produkte-de.txt';

test('Die mitgelieferte Datenbank ist vollständig, lesbar und nennt Quelle und Lizenz', () => {
  const text = fs.readFileSync(FILE, 'utf8');
  assert.match(text, /^# .*Open Food Facts/);
  assert.match(text, /ODbL/);
  assert.match(text, /^# Stand: \d{4}-\d{2}-\d{2}$/m);
  assert.ok(text.length < 2_500_000, `zu groß: ${text.length}`);
  const db = parseProductDb(text);
  assert.ok(db.size >= 15_000, `nur ${db.size} Produkte`);
  const bad = [];
  for (const [code, line] of db.rows) {
    const p = findInDb(db, code);
    const values = [p.kcal, p.protein, p.carbs, p.fat];
    if (line.split('\t').length !== 9 || normalizeBarcode(code) !== code || !p.name || p.name.length > 80
      || values.some((v) => !Number.isFinite(v) || v < 0) || p.kcal > 910) bad.push(line);
  }
  assert.deepEqual(bad.slice(0, 5), []);
});
