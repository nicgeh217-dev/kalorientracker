import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanText, fold, fullName } from '../src/product-name.js';
import { parseProductDb, findInDb, searchDb, loadProductDb, resolveBarcode, otherProducts, isSearchable, MIN_QUERY } from '../src/product-db.js';

const T = '\t';
const row = (...c) => c.join(T);
const TEXT = [
  '# Quelle: Open Food Facts, Lizenz ODbL 1.0', '# Stand: 2026-12-22',
  row('4001686301265', 'Haribo Goldbären', 343, 6.9, 77, 0.5, '', 46, 25),
  row('4000417025005', 'Ritter Sport Marzipan', 494, 7, 52, 27, 5, 50, 16.7),
  row('20267605', 'Alesto Cashewkerne', 603, 18.9, 26.7, 47.2, 3.3, 5.9, ''),
  row('4008400404127', 'Ferrero nutella', 539, 6.3, 57.5, 30.9, '', 56.3, 15),
  row('4001686399999', 'Haribo Saure Goldbären', 340, 6, 77, 0, 0, 47, ''),
  '',
].join('\n');

test('cleanText: Leerzeichen, HTML-Zeichen und Steuerzeichen aufräumen', () => {
  assert.equal(cleanText('  Müller &amp; Co  Joghurt\tErdbeer\n'), 'Müller & Co Joghurt Erdbeer');
  assert.equal(cleanText('&quot;Bio&quot; Milch'), '"Bio" Milch');
  assert.equal(cleanText(null), '');
});

test('fold: Umlaute, Akzente, Groß- und Kleinschreibung und ß spielen keine Rolle', () => {
  assert.equal(fold('Müsli-Riegel Crème'), 'musli riegel creme');
  assert.equal(fold('Süßstoff'), 'sussstoff');
});

test('fullName: Marke davor, aber nie doppelt', () => {
  assert.equal(fullName('Ritter Sport', 'Marzipan'), 'Ritter Sport Marzipan');
  assert.equal(fullName('Ritter Sport', 'RITTER SPORT Marzipan'), 'RITTER SPORT Marzipan');
  assert.equal(fullName('Ferrero, Nutella', 'Nutella'), 'Nutella');
  assert.equal(fullName('Alesto, 0x Lidl 01.26', 'Cashewkerne'), 'Alesto Cashewkerne');
  assert.equal(fullName('Coca-Cola', 'Coca Cola Zero'), 'Coca Cola Zero');
  assert.equal(fullName('', 'Vollmilch'), 'Vollmilch');
  assert.equal(fullName('ja!', ''), '');
  assert.ok(fullName('Marke', 'x'.repeat(200)).length <= 80);
});

test('fullName: Die Marke zählt nur als ganzes Wort', () => {
  assert.equal(fullName('Ja', 'Jaffa Kekse'), 'Ja Jaffa Kekse');
});

test('parseProductDb: Kopf und leere Zeilen zählen nicht, leere Felder sind unbekannt', () => {
  const db = parseProductDb(TEXT);
  assert.equal(db.size, 5);
  assert.deepEqual(findInDb(db, '4001686301265'), {
    code: '4001686301265', name: 'Haribo Goldbären', basis: 'per100g', servingGrams: 25, kcal: 343, protein: 6.9, carbs: 77, fat: 0.5, fiber: null, sugar: 46,
  });
});

test('findInDb: EAN-8, UPC mit 12 Stellen und Leerzeichen, unbekannt ergibt null', () => {
  const db = parseProductDb(TEXT);
  assert.equal(findInDb(db, '20267605').name, 'Alesto Cashewkerne');
  assert.equal(findInDb(db, '4 001686 301265').name, 'Haribo Goldbären');
  assert.equal(findInDb(db, '4006381333931'), null);
  assert.equal(findInDb(db, 'Quatsch'), null);
  assert.equal(findInDb(null, '4001686301265'), null);
});

test('searchDb: alle Wörter müssen vorkommen, Reihenfolge egal, ohne Umlaute auffindbar', () => {
  const db = parseProductDb(TEXT);
  assert.deepEqual(searchDb(db, 'haribo gold').hits.map((h) => h.name), ['Haribo Goldbären', 'Haribo Saure Goldbären']);
  assert.deepEqual(searchDb(db, 'marzipan ritter').hits.map((h) => h.name), ['Ritter Sport Marzipan']);
  assert.deepEqual(searchDb(db, 'goldbaren').hits.length, 2);
  assert.deepEqual(searchDb(db, 'goldbaeren').hits.length, 2);
  assert.deepEqual(searchDb(db, 'gibt es nicht').hits, []);
});

test('searchDb: Wortanfänge vor Treffern mitten im Wort, sonst nach Beliebtheit', () => {
  const db = parseProductDb([row('4000417025005', 'Vollkornbrot', 200, 7, 40, 1, '', '', ''), row('4001686301265', 'Brot mit Kernen', 250, 9, 40, 5, '', '', '')].join('\n'));
  assert.deepEqual(searchDb(db, 'brot').hits.map((h) => h.name), ['Brot mit Kernen', 'Vollkornbrot']);
});

test('searchDb: zu kurze Eingabe sucht nicht, viele Treffer werden begrenzt', () => {
  const db = parseProductDb(TEXT);
  assert.equal(MIN_QUERY, 3);
  assert.deepEqual(searchDb(db, 'ha'), { hits: [], more: 0 });
  assert.deepEqual(searchDb(db, '  '), { hits: [], more: 0 });
  assert.deepEqual(searchDb(null, 'haribo'), { hits: [], more: 0 });
  const r = searchDb(db, 'gold', 1);
  assert.equal(r.hits.length, 1);
  assert.equal(r.more, 1);
});

test('loadProductDb: lädt nur einmal, ein Fehler wirft nicht und wird später neu versucht', async () => {
  let calls = 0;
  let fail = true;
  const fetchFn = async () => { calls += 1; if (fail) throw new Error('offline'); return { ok: true, text: async () => TEXT }; };
  assert.equal(await loadProductDb(fetchFn), null);
  fail = false;
  const [a, b] = await Promise.all([loadProductDb(fetchFn), loadProductDb(fetchFn)]);
  assert.equal(a.size, 5);
  assert.equal(a, b);
  assert.equal(calls, 2);
});

test('loadProductDb: eine Fehlerseite ist keine Datenbank', async () => {
  const mod = await import(`../src/product-db.js?neu=${Date.now()}`);
  assert.equal(await mod.loadProductDb(async () => ({ ok: false, status: 404, text: async () => 'nicht da' })), null);
  assert.equal(await mod.loadProductDb(async () => ({ ok: true, text: async () => '<!doctype html><html></html>' })), null);
});

test('resolveBarcode: eigene Produkte zuerst, dann die eingebaute Datenbank, erst dann das Netz', async () => {
  const db = parseProductDb(TEXT);
  const own = [{ id: 7, name: 'Mein Name', barcode: '4001686301265' }];
  let online = 0;
  const lookup = async () => { online += 1; return { ok: true, label: { name: 'Aus dem Netz' } }; };
  const deps = { products: own, loadDb: async () => db, lookup };
  assert.deepEqual(await resolveBarcode('4001686301265', deps), { source: 'own', product: own[0] });
  const hit = await resolveBarcode('4000417025005', deps);
  assert.equal(hit.source, 'db');
  assert.equal(hit.label.name, 'Ritter Sport Marzipan');
  assert.equal(online, 0);
  assert.deepEqual(await resolveBarcode('4006381333931', deps), { source: 'online', label: { name: 'Aus dem Netz' } });
  assert.equal(online, 1);
});

test('resolveBarcode: ohne Datenbank geht es online weiter, sonst unbekannt mit Grund', async () => {
  const none = { products: [], loadDb: async () => null };
  assert.equal((await resolveBarcode('4000417025005', { ...none, lookup: async () => ({ ok: true, label: {} }) })).source, 'online');
  assert.deepEqual(await resolveBarcode('4000417025005', { ...none, lookup: async () => ({ ok: false, notFound: true }) }), { source: 'unknown', error: null });
  assert.deepEqual(await resolveBarcode('4000417025005', { ...none, lookup: async () => ({ ok: false, error: 'offline' }) }), { source: 'unknown', error: 'offline' });
});

test('otherProducts: Produkte mit einem eigenen Eintrag stehen nicht doppelt da', () => {
  const found = searchDb(parseProductDb(TEXT), 'goldbären');
  const own = [{ name: 'Meine Goldbären', barcode: '4001686301265' }, { name: 'ohne Code' }];
  assert.deepEqual(otherProducts(found, own).hits.map((h) => h.name), ['Haribo Saure Goldbären']);
  assert.equal(otherProducts(found, []).hits.length, 2);
});

test('fullName: Firmennamen statt Marken werden vermieden', () => {
  assert.equal(fullName('Coca-Cola Company', 'Coca-Cola Original'), 'Coca-Cola Original');
  assert.equal(fullName('Monster Beverage Corporation', 'Monster Energy Ultra White'), 'Monster Energy Ultra White');
  assert.equal(fullName('Danone Belux nv, Alpro', 'Haferdrink Ohne Zucker'), 'Alpro Haferdrink Ohne Zucker');
  assert.equal(fullName('Mestemacher GmbH', 'Roggenbrot'), 'Mestemacher GmbH Roggenbrot', 'einzige Angabe bleibt');
});

test('cleanText: Emojis und Schrägstriche aus Namen entfernen', () => {
  assert.equal(cleanText('Original \\\\\\ 🔺 3x Butter ❤️'), 'Original 3x Butter');
});

test('searchDb: dasselbe Produkt in mehreren Packungen steht nur einmal da', () => {
  const db = parseProductDb([
    row('4008400401621', 'Ferrero Nutella', 539, 6.3, 57.5, 30.9, '', '', 15),
    row('4008400404127', 'Ferrero nutella', 538, 6.3, 57.5, 30.9, '', '', 15),
    row('4001686301265', 'Ferrero Nutella', 300, 6, 30, 17, '', '', ''),
  ].join('\n'));
  const r = searchDb(db, 'nutella');
  assert.deepEqual(r.hits.map((h) => h.code), ['4008400401621', '4001686301265'], 'andere Kalorien: anderes Produkt');
  assert.equal(searchDb(db, 'nutella', 1).more, 1);
});

test('searchDb: ganze Wörter vor Wortanfängen', () => {
  const db = parseProductDb([row('4000417025005', 'Milkana Schmelzkäse', 299, 8, 8, 26, '', '', ''), row('4001686301265', 'Milka Noisette', 557, 6, 57, 34, '', '', '')].join('\n'));
  assert.deepEqual(searchDb(db, 'milka').hits.map((h) => h.name), ['Milka Noisette', 'Milkana Schmelzkäse']);
});

test('cleanText: Preise gehören nicht in den Namen', () => {
  assert.equal(cleanText('Joghurt griechischer Art 1kg 2.19€'), 'Joghurt griechischer Art');
  assert.equal(cleanText('Express Reis 250g 1,29€ 1kg 5,16€'), 'Express Reis');
  assert.equal(cleanText('Apfelsaft 100 % Direktsaft 1.49 € 2023 1l 1.19€'), 'Apfelsaft 100 % Direktsaft 2023');
  assert.equal(cleanText('Milch 1,5% Fett 1l'), 'Milch 1,5% Fett 1l');
});

const brands = parseProductDb([
  row('4001686301265', 'Tic Tac Coca Cola', 388, 0, 95, 0.5, '', '', ''),
  row('5000112546415', 'Coca-Cola Original', 42, 0, 10.6, 0, '', '', 250),
  row('4260107222033', 'fritz-kola', 42, 0, 9.9, 0, '', '', ''),
  row('4000417025005', 'Ritter Sport Marzipan', 494, 7, 52, 27, '', '', ''),
  row('4100130014280', "Beck's Pils", 41, 0, 3, 0, '', '', ''),
  row('5000159492737', "M&M's Peanut", 524, 10, 59, 27, '', '', ''),
  row('4388860582710', 'ja! Erdnüsse', 603, 28.4, 10.4, 48.1, '', '', ''),
  row('4337256164870', 'Club Rotwein', 80, 0, 2, 0, '', '', ''),
].join('\n'));
const names = (q) => searchDb(brands, q).hits.map((h) => h.name);

test('searchDb: Apostrophe spielen keine Rolle', () => {
  for (const q of ['becks', "beck's", 'beck’s', 'Beck´s Pils']) assert.deepEqual(names(q), ["Beck's Pils"], q);
});

test('searchDb: zusammengeschriebene Marken werden gefunden', () => {
  assert.deepEqual(names('fritzkola'), ['fritz-kola']);
  assert.deepEqual(names('rittersport marzipan'), ['Ritter Sport Marzipan']);
  assert.ok(names('cocacola').includes('Coca-Cola Original'));
  assert.ok(!names('brotw').length, 'nicht über Wortgrenzen mitten im Wort ("Club Rotwein")');
});

test('searchDb: kurze Marken mit Sonderzeichen zählen als drei Zeichen', () => {
  assert.equal(names('ja!')[0], 'ja! Erdnüsse');
  assert.equal(names('m&m')[0], "M&M's Peanut");
  assert.equal(isSearchable('ja'), false);
  assert.equal(isSearchable('ja!'), true);
  assert.equal(isSearchable('!!!'), false);
});

test('cleanText: lange Artikelnummern gehören nicht in den Namen', () => {
  assert.equal(cleanText('Milsani H-Vollmilch 3,5 % Fett 4061462842986'), 'Milsani H-Vollmilch 3,5 % Fett');
});
