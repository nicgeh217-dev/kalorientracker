import { fullName } from './product-name.js';
import { tr, LANG } from './i18n.js';

// Strichcodes (EAN/UPC): prüfen, vergleichen, Produkte finden und bei Open Food Facts nachschlagen.

// Prüfziffer nach EAN/UPC: Von rechts mit 1, 3, 1, 3 … gewichtet, die Summe muss durch 10 teilbar sein.
function checksumOk(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i += 1) {
    const d = Number(digits[digits.length - 1 - i]);
    sum += d * (i % 2 === 0 ? 1 : 3);
  }
  return sum % 10 === 0;
}

// Gibt den Code in einheitlicher Form (8 oder 13 Stellen) zurück, sonst null. UPC-A (12 Stellen) wird zu EAN-13.
export function normalizeBarcode(raw) {
  const digits = String(raw ?? '').replace(/[\s-]/g, '');
  if (!/^\d+$/.test(digits)) return null;
  if (![8, 12, 13, 14].includes(digits.length)) return null;
  if (!checksumOk(digits)) return null;
  if (digits.length === 12) return `0${digits}`;
  if (digits.length === 14) return digits.startsWith('0') ? digits.slice(1) : digits;
  return digits;
}

export function sameBarcode(a, b) {
  const x = normalizeBarcode(a);
  return x != null && x === normalizeBarcode(b);
}

export function findProductByBarcode(products, code) {
  const wanted = normalizeBarcode(code);
  if (!wanted) return null;
  return products.find((p) => p.barcode && normalizeBarcode(p.barcode) === wanted) ?? null;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);
// Menge in Gramm aus einer Zahl oder einem Text wie '40' (Open Food Facts liefert beides).
const grams = (v) => { const n = typeof v === 'string' ? Number(v.replace(',', '.')) : v; return typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 2000 ? n : null; };
// Was als "1 Portion" gilt: die eingetragene Portion, sonst die ganze Packung, wenn man sie auf einmal isst (ein Riegel, ein Becher Joghurt, aber keine Tafel Schokolade).
// Über 1000 kcal ist auch die eingetragene Portion ein ganzes Glas oder eine Großpackung.
const SMALL_PACK = { grams: 150, kcal: 300 };
const PORTION_MAX_KCAL = 1000;
export function portionGrams(serving, pack, kcalPer100g = 0) {
  const kcal = (g) => (g * kcalPer100g) / 100;
  const s = grams(serving);
  if (s != null) return kcal(s) <= PORTION_MAX_KCAL ? s : null;
  const p = grams(pack);
  return p != null && p <= SMALL_PACK.grams && kcal(p) <= SMALL_PACK.kcal ? p : null;
}
const round1 = (n) => (n == null ? null : Math.round(n * 10) / 10);

// Open Food Facts -> Werte pro 100 g im Format der App. null, wenn nichts Brauchbares (Name und Kalorien) da ist.
export function parseOpenFoodFacts(json) {
  if (!json || json.status !== 1 || !json.product) return null;
  const p = json.product;
  const n = p.nutriments ?? {};
  const name = fullName(p.brands, p[`product_name_${LANG}`] || p.product_name);
  let kcal = num(n['energy-kcal_100g']);
  if (kcal == null && num(n.energy_100g) != null) kcal = n.energy_100g / 4.184; // nur kJ angegeben
  if (!name || kcal == null) return null;
  return {
    name,
    basis: 'per100g',
    servingGrams: portionGrams(p.serving_quantity, p.product_quantity, kcal),
    kcal: Math.round(kcal),
    protein: round1(num(n.proteins_100g)),
    carbs: round1(num(n.carbohydrates_100g)),
    fat: round1(num(n.fat_100g)),
    fiber: round1(num(n.fiber_100g)),
    sugar: round1(num(n.sugars_100g)),
  };
}

export async function lookupOpenFoodFacts(code, fetchFn = (...a) => fetch(...a)) {
  const barcode = normalizeBarcode(code);
  if (!barcode) return { ok: false, error: tr('Das ist kein gültiger Strichcode.') };
  try {
    const res = await fetchFn(`https://world.openfoodfacts.org/api/v2/product/${barcode}.json?fields=product_name,product_name_${LANG},brands,nutriments,serving_quantity,product_quantity`);
    if (res.status === 404) return { ok: false, notFound: true };
    if (!res.ok) return { ok: false, error: tr`Open Food Facts hat mit Fehler ${res.status} geantwortet.` };
    const label = parseOpenFoodFacts(await res.json());
    return label ? { ok: true, label } : { ok: false, notFound: true };
  } catch {
    return { ok: false, error: tr('Keine Verbindung zum Internet oder zu Open Food Facts.') };
  }
}
