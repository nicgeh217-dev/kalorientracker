import { el, openSheet, closeSheet, parseNum, segmented, toast } from '../dom.js';
import { updateProduct, deleteProduct, restoreProduct, listProducts } from '../db.js';
import { normalizeBarcode, findProductByBarcode } from '../barcode.js';
import { isNativeApp } from '../native-camera.js';
import { scanBarcode } from '../native-scanner.js';
import { refreshCurrent } from '../nav.js';
import { tr } from '../i18n.js';

const EXTRA_FIELDS = [['fiber', tr('Ballaststoffe (g)')], ['sugar', tr('Zucker (g)')]];
const FIELDS = [['kcal', tr('Kalorien (kcal)')], ['protein', 'Protein (g)'], ['carbs', tr('Kohlenhydrate (g)')], ['fat', tr('Fett (g)')]];

// Produkt umbenennen, Werte korrigieren oder löschen. Bereits gespeicherte Mahlzeiten bleiben unverändert.
export function openProductForm(p) {
  const val = (v) => (v == null ? '' : String(v));
  const name = el('input', { value: p.name });
  const basis = el('select', {},
    el('option', { value: 'perServing', selected: p.basis !== 'per100g', 'data-short': tr('Pro Portion') }, tr('pro Portion')),
    el('option', { value: 'per100g', selected: p.basis === 'per100g', 'data-short': tr('Pro 100 g') }, tr('pro 100 g')));
  const serving = el('input', { inputMode: 'decimal', value: val(p.servingGrams), placeholder: tr('Gramm pro Portion (optional)') });
  const inputs = Object.fromEntries([...FIELDS, ...EXTRA_FIELDS].map(([k]) => [k, el('input', { inputMode: 'decimal', value: val(p[k]) })]));
  const barcode = el('input', { inputMode: 'numeric', value: p.barcode ?? '', placeholder: tr('z. B. 8801073210080'), 'aria-label': tr('Strichcode') });
  const scanBtn = isNativeApp() ? el('button', { type: 'button', class: 'small ghost', onClick: async () => {
    try {
      const raw = await scanBarcode({ onInstalling: () => toast(tr('Der Scanner wird einmalig geladen.')) });
      if (raw == null) return;
      const code = normalizeBarcode(raw);
      if (!code) return toast(tr('Dieser Strichcode wurde nicht sicher erkannt. Versuche es noch einmal.'));
      barcode.value = code;
    } catch (e) { toast(e?.message || tr('Der Scanner konnte nicht geöffnet werden.')); }
  } }, tr('Scannen')) : null;
  const msg = el('div');

  // Etikettenfoto als Beleg, nur vorhanden, wenn die KI beim Lesen unsicher war. Bleibt lokal auf dem Gerät.
  let dropPhoto = false;
  let photoBox = null;
  if (p.labelPhoto) {
    const img = el('img', { class: 'labelphoto', src: URL.createObjectURL(p.labelPhoto), alt: tr('Etikettenfoto') });
    img.addEventListener('click', () => img.classList.toggle('big'));
    photoBox = el('div', {},
      el('label', {}, tr('Etikettenfoto (zum Nachprüfen, antippen zum Vergrößern)')), img,
      el('button', { type: 'button', class: 'small ghost', style: 'margin-top:8px', onClick: () => { dropPhoto = true; photoBox.remove(); } }, tr('Foto löschen')));
  }

  async function save() {
    const next = {
      ...p,
      name: name.value.trim(),
      basis: basis.value,
      servingGrams: parseNum(serving.value),
      kcal: parseNum(inputs.kcal.value),
      protein: parseNum(inputs.protein.value),
      carbs: parseNum(inputs.carbs.value),
      fat: parseNum(inputs.fat.value),
      fiber: parseNum(inputs.fiber.value),
      sugar: parseNum(inputs.sugar.value),
    };
    const typed = barcode.value.trim();
    if (typed) {
      const code = normalizeBarcode(typed);
      if (!code) return msg.replaceChildren(el('div', { class: 'note bad' }, tr('Der Strichcode ist ungültig (Länge oder Prüfziffer stimmt nicht). Scanne ihn oder tippe alle Ziffern ab.')));
      const other = findProductByBarcode((await listProducts()).filter((x) => x.id !== p.id), code);
      if (other) return msg.replaceChildren(el('div', { class: 'note bad' }, tr`Dieser Strichcode gehört schon zu „${other.name}“.`));
      next.barcode = code;
    } else {
      delete next.barcode;
    }
    if (dropPhoto) delete next.labelPhoto;
    if (!next.name) return msg.replaceChildren(el('div', { class: 'note bad' }, tr('Bitte einen Namen eingeben.')));
    if (next.kcal == null) return msg.replaceChildren(el('div', { class: 'note bad' }, tr('Kalorien fehlen oder sind ungültig.')));
    try {
      await updateProduct(next);
      closeSheet();
      refreshCurrent();
    } catch {
      msg.replaceChildren(el('div', { class: 'note bad' }, tr('Speichern fehlgeschlagen. Bitte erneut versuchen.')));
    }
  }

  async function remove() {
    try {
      await deleteProduct(p.id);
      closeSheet();
      refreshCurrent();
      toast(tr`${p.name} gelöscht. Eingetragene Mahlzeiten bleiben erhalten.`, tr('Rückgängig'), async () => { await restoreProduct(p); refreshCurrent(); });
    } catch {
      msg.replaceChildren(el('div', { class: 'note bad' }, tr('Löschen fehlgeschlagen. Bitte erneut versuchen.')));
    }
  }

  openSheet(
    el('h1', {}, tr('Produkt bearbeiten')),
    el('label', {}, 'Name'), name,
    el('label', {}, tr('Nährwerte gelten')), segmented(basis),
    el('label', {}, tr('Gramm pro Portion (optional)')), serving,
    el('div', { class: 'grid2' }, ...[...FIELDS, ...EXTRA_FIELDS].map(([k, label]) => el('div', {}, el('label', {}, label), inputs[k]))),
    el('label', {}, tr('Strichcode (optional)')),
    el('div', { class: 'row' }, barcode, scanBtn),
    photoBox,
    msg,
    el('div', { class: 'actions' },
      el('button', { class: 'btn', onClick: closeSheet }, tr('Abbrechen')),
      el('button', { class: 'primary', onClick: save }, tr('Speichern')),
      el('button', { class: 'btn danger wide', onClick: remove }, tr('Produkt löschen'))));
}
