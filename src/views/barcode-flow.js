import { el, openSheet, closeSheet, toast } from '../dom.js';
import { listProducts } from '../db.js';
import { normalizeBarcode } from '../barcode.js';
import { resolveBarcode } from '../product-db.js';
import { scanBarcode } from '../native-scanner.js';
import { openMealForm } from './meal-form.js';
import { startScanWithPicker, startDescribe, startLookup } from './scan.js';

// Strichcode scannen und das Produkt eintragen. Reihenfolge: 1. eigene Produkte, 2. eingebaute Datenbank, 3. Open Food Facts, 4. Foto der Tabelle (der Code wird dann gemerkt).
export async function startBarcodeScan() {
  let raw;
  try {
    raw = await scanBarcode({ onInstalling: () => toast('Der Scanner wird einmalig geladen. Das kann einen Moment dauern.') });
  } catch (e) {
    toast(e?.message || 'Der Scanner konnte nicht geöffnet werden.');
    return undefined;
  }
  if (raw == null) return undefined;
  const code = normalizeBarcode(raw);
  if (!code) { toast('Dieser Strichcode wurde nicht sicher erkannt. Versuche es noch einmal.'); return undefined; }

  const found = await resolveBarcode(code, { products: await listProducts() });
  if (found.source === 'own') return openMealForm({ ...found.product, productId: found.product.id }, { info: `Gefunden: ${found.product.name} (aus deinen Produkten)` });
  if (found.source === 'db') return openDbProduct(found.label);
  if (found.source === 'online') {
    return openMealForm({ ...found.label, barcode: code }, {
      barcode: code,
      info: `Aus Open Food Facts, Strichcode ${code}. Prüfe die Werte mit der Packung.`,
    });
  }
  return showUnknown(code, found);
}

// Produkt aus der eingebauten Datenbank eintragen (Scan und Namenssuche). Beim Speichern landet es bei den eigenen Produkten.
export function openDbProduct({ code, ...label }) {
  return openMealForm({ ...label, barcode: code }, {
    barcode: code,
    info: 'Aus der Produktdatenbank (Open Food Facts). Prüfe die Werte mit der Packung.',
  });
}

function showUnknown(code, found) {
  const offline = Boolean(found.error);
  openSheet(
    el('h1', {}, 'Produkt unbekannt'),
    el('div', { class: 'note warn' }, offline
      ? `${found.error} Strichcode: ${code}. Du kannst die Nährwerttabelle fotografieren, die App merkt sich den Code dazu.`
      : `Dieses Produkt kenne ich noch nicht (Strichcode ${code}). Schlag es im Netz nach oder fotografiere die Nährwerttabelle. Die App merkt sich den Code, beim nächsten Scan ist das Produkt sofort da.`),
    el('div', { class: 'actions' },
      offline ? null : el('button', { class: 'primary wide', onClick: () => { closeSheet(); startLookup({ barcode: code }); } }, 'Im Netz nachschlagen'),
      el('button', { class: offline ? 'primary wide' : 'btn wide', onClick: () => { closeSheet(); startScanWithPicker({ camera: true, barcode: code }); } }, 'Nährwerttabelle fotografieren'),
      el('button', { class: 'btn', onClick: () => { closeSheet(); startDescribe({ barcode: code }); } }, 'Beschreiben'),
      el('button', { class: 'btn', onClick: () => { closeSheet(); openMealForm(null, { barcode: code }); } }, 'Manuell'),
      el('button', { class: 'btn wide', onClick: closeSheet }, 'Abbrechen')));
}
