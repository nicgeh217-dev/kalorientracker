// Macht aus den deutschen Produkten (scripts/products-fetch.py) die Datenbank der App: data/produkte-de.txt.
// Aufruf: node scripts/build-products.mjs ORDNER/de.jsonl [Anzahl]
// Danach den ausgegebenen Namen in sw.js bei PRODUCT_CACHE eintragen (ein Test prüft das).
import { createReadStream, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { normalizeBarcode, portionGrams } from '../src/barcode.js';
import { cleanText, fullName } from '../src/product-name.js';

const OUT = 'data/produkte-de.txt';

// Name des Offline-Speichers in sw.js: Stand und Kurzform des Inhalts. Neue Daten heißen neu, also laden Browser sie neu.
export function productCacheName(text) {
  const stand = /^# Stand: (\S+)/m.exec(text)[1];
  return `produkte-${stand}-${createHash('sha256').update(text.replace(/\r/g, '')).digest('hex').slice(0, 8)}`;
}

const COUNT = 20_000;

const round1 = (n) => Math.round(n * 10) / 10;

// Werte je 100 g oder null, wenn etwas fehlt oder nicht stimmen kann.
function values(product) {
  const raw = Object.fromEntries((product.nutriments ?? []).filter((x) => Number.isFinite(x.g)).map((x) => [x.name, x.g]));
  const kcal = raw['energy-kcal'] ?? (raw.energy == null ? null : raw.energy / 4.184);
  const { proteins: protein, carbohydrates: carbs, fat, fiber = null, sugars: sugar = null } = raw;
  const alcohol = Math.max(0, raw.alcohol ?? 0); // oft automatisch geschätzt, dabei kommt auch -0,01 vor
  const polyols = Math.max(0, raw.polyols ?? 0);
  if ([kcal, protein, carbs, fat].some((v) => v == null)) return null;
  if ([kcal, protein, carbs, fat, fiber ?? 0, sugar ?? 0].some((v) => v < 0)) return null;
  if (kcal > 910 || protein + carbs + fat > 105 || (sugar ?? 0) > carbs + 1 || (fiber ?? 0) > 100) return null;
  // Passen die Kalorien zu den Nährwerten? Ballaststoffe und Zuckeraustauschstoffe haben weniger Energie, Alkohol (Vol.-%) kommt dazu.
  const base = 4 * protein + 4 * carbs + 9 * fat;
  const low = base - 2 * (fiber ?? 0) - 4 * polyols;
  const high = base + 2 * (fiber ?? 0) + 5.6 * alcohol;
  const slack = Math.max(20, 0.2 * kcal);
  if (kcal < low - slack || kcal > high + slack) return null;
  return [Math.round(kcal), round1(protein), round1(carbs), round1(fat), fiber == null ? '' : round1(fiber), sugar == null ? '' : round1(sugar)];
}

function nameOf(product) {
  const by = (lang) => cleanText(product.names?.find((n) => n.lang === lang)?.text);
  return fullName(product.brands, by('de') || by('main'));
}

export function toRow(product) {
  const code = normalizeBarcode(product.code);
  // 13 Stellen mit 2 (oder 02) am Anfang druckt der Laden selbst, darin steckt der Preis oder das Gewicht.
  if (!code || (code.length === 13 && /^0?2/.test(code))) return null;
  const name = nameOf(product);
  const v = values(product);
  if (!name || !v) return null;
  const portion = portionGrams(product.serving_quantity, product.product_quantity, v[0]);
  return [code, name, ...v, portion == null ? '' : round1(portion)].join('\t');
}

// Rang in Deutschland aus Marken wie "top-5000-de-scans-2025": die beste Stufe der letzten beiden Jahre mit Angabe.
export function popularity(product) {
  const tiers = (product.popularity ?? []).map((t) => /^top-(\d+)-de-scans-(\d{4})$/.exec(t)).filter(Boolean)
    .map((m) => ({ tier: Number(m[1]), year: Number(m[2]) }));
  const latest = Math.max(...tiers.map((t) => t.year));
  return Math.min(...tiers.filter((t) => t.year >= latest - 1).map((t) => t.tier));
}

export function buildLines(products, count = COUNT) {
  const rows = new Map();
  for (const p of products) {
    const line = toRow(p);
    if (!line) continue;
    const code = line.slice(0, line.indexOf('\t'));
    const entry = { line, tier: popularity(p), scans: p.unique_scans_n ?? 0 };
    const old = rows.get(code);
    if (!old || before(entry, old) < 0) rows.set(code, entry);
  }
  return [...rows.values()].sort(before).slice(0, count).map((r) => r.line);
}

function before(a, b) {
  if (a.tier !== b.tier) return a.tier < b.tier ? -1 : 1;
  return b.scans - a.scans;
}

async function main(file, count) {
  const products = [];
  let total = 0;
  for await (const line of createInterface({ input: createReadStream(file, 'utf8') })) {
    if (!line) continue;
    total += 1;
    const p = JSON.parse(line);
    if (p.unique_scans_n > 0 || p.popularity?.length) products.push(p); // nie gescannt: kommt ohnehin nicht unter die ersten
  }
  const lines = buildLines(products, count);
  const head = [
    '# Auszug aus Open Food Facts (https://openfoodfacts.org), Produkte aus Deutschland, bearbeitet für diese App',
    '# Lizenz der Datenbank: Open Database License (ODbL) 1.0, https://opendatacommons.org/licenses/odbl/1-0/',
    `# Stand: ${new Date().toISOString().slice(0, 10)}`,
    '# Strichcode, Name, kcal, Eiweiß, Kohlenhydrate, Fett, Ballaststoffe, Zucker (je 100 g), Portion in g',
  ];
  mkdirSync('data', { recursive: true });
  const text = `${[...head, ...lines].join('\n')}\n`;
  writeFileSync(OUT, text);
  console.log(`${total} Produkte gelesen, ${products.length} davon gescannt, ${lines.length} nach ${OUT} geschrieben.\nJetzt in sw.js eintragen: const PRODUCT_CACHE = '${productCacheName(text)}'`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!process.argv[2]) throw new Error('Aufruf: node scripts/build-products.mjs ORDNER/de.jsonl [Anzahl]');
  await main(process.argv[2], Number(process.argv[3]) || COUNT);
}
