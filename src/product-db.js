import { findProductByBarcode, lookupOpenFoodFacts, normalizeBarcode } from './barcode.js';
import { fold, nameMatcher, searchText } from './product-name.js';

// Eingebaute Datenbank mit den in Deutschland meistgescannten Produkten (Auszug aus Open Food Facts, ODbL).
// Eine Zeile je Produkt, mit Tabulator getrennt, das beliebteste zuerst:
// Strichcode, Name, kcal, Eiweiß, Kohlenhydrate, Fett, Ballaststoffe, Zucker (je 100 g), Portionsgramm. Leer = unbekannt.
// Erstellt mit scripts/build-products.mjs.

export const DB_URL = 'data/produkte-de.txt';
export const MIN_QUERY = 3;
const MAX_HITS = 20;

export function parseProductDb(text) {
  const rows = new Map(); // Strichcode -> Zeile, erst bei einem Treffer in Werte zerlegt
  for (const line of String(text ?? '').split('\n')) {
    if (!line || line.startsWith('#')) continue;
    const cut = line.indexOf('\t');
    if (cut > 0) rows.set(line.slice(0, cut), line);
  }
  return { rows, size: rows.size, index: null };
}

function toLabel(line) {
  const c = line.split('\t');
  const n = (i) => (c[i] == null || c[i].trim() === '' ? null : Number(c[i]));
  return {
    code: c[0], name: c[1], basis: 'per100g', servingGrams: n(8),
    kcal: n(2), protein: n(3), carbs: n(4), fat: n(5), fiber: n(6), sugar: n(7),
  };
}

export function findInDb(db, code) {
  const line = db?.rows.get(normalizeBarcode(code));
  return line ? toLabel(line) : null;
}

// Lang genug zum Suchen? Gezählt wird, was getippt wurde, damit auch "ja!" und "m&m" gehen.
export const isSearchable = (query) => String(query ?? '').replace(/\s/g, '').length >= MIN_QUERY && fold(query) !== '';

// Zuerst Treffer mit ganzen Wörtern, dann mit Wortanfängen, dann der Rest. Innerhalb davon nach Beliebtheit.
export function searchDb(db, query, limit = MAX_HITS) {
  if (!db || !isSearchable(query)) return { hits: [], more: 0 };
  db.index ??= [...db.rows.values()].map((line) => {
    const [, name, kcal] = line.split('\t', 3);
    return { line, kcal: Number(kcal), text: searchText(name) };
  });
  const match = nameMatcher(query);
  const tiers = [[], [], []];
  for (const e of db.index) tiers[match(e.text)]?.push(e);
  const found = onePerProduct(tiers.flat());
  return { hits: found.slice(0, limit).map((e) => toLabel(e.line)), more: Math.max(0, found.length - limit) };
}

// Dasselbe Produkt gibt es oft mit mehreren Strichcodes (andere Packungsgröße). Gleicher Name und fast gleiche Kalorien: nur das beliebteste zeigen.
function onePerProduct(entries) {
  const seen = new Map();
  return entries.filter(({ text, kcal }) => {
    const kcals = seen.get(text.name) ?? [];
    if (kcals.some((k) => Math.abs(k - kcal) <= Math.max(5, 0.05 * k))) return false;
    seen.set(text.name, [...kcals, kcal]);
    return true;
  });
}

let pending = null;

// Lädt die Datei erst, wenn sie gebraucht wird, und nur einmal. Wirft nie: null, wenn sie gerade nicht zu haben ist (später neuer Versuch).
export function loadProductDb(fetchFn = (...a) => fetch(...a)) {
  pending ??= (async () => {
    try {
      const res = await fetchFn(DB_URL);
      const db = res.ok ? parseProductDb(await res.text()) : null;
      if (db?.size) return db;
    } catch { /* offline oder Datei fehlt */ }
    pending = null;
    return null;
  })();
  return pending;
}

// Gescannter Strichcode: eigene Produkte (mit deinen Korrekturen), eingebaute Datenbank, dann Open Food Facts im Netz.
export async function resolveBarcode(code, { products, loadDb = loadProductDb, lookup = lookupOpenFoodFacts }) {
  const own = findProductByBarcode(products, code);
  if (own) return { source: 'own', product: own };
  const label = findInDb(await loadDb(), code);
  if (label) return { source: 'db', label };
  const online = await lookup(code);
  return online.ok ? { source: 'online', label: online.label } : { source: 'unknown', error: online.error ?? null };
}

// Suchtreffer ohne die Produkte, die es schon bei den eigenen gibt (gleicher Strichcode).
export function otherProducts({ hits, more }, own) {
  return { hits: hits.filter((h) => !findProductByBarcode(own, h.code)), more };
}
