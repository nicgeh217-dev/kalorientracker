import { el, openSheet, closeSheet, toast } from '../dom.js';
import { analyzeFood, lookupOnline, resizeImage, MAX_PHOTOS } from '../gemini.js';
import { getSettings, addQueued, deleteQueued } from '../db.js';
import { showView, refreshCurrent } from '../nav.js';
import { viewedDateKey } from '../state.js';
import { openMealForm } from './meal-form.js';
import { openKeySetup } from './key-setup.js';
import { isNativeApp, takePhoto, pickPhotos } from '../native-camera.js';
import { tr, decimal } from '../i18n.js';

// state: { photos: [{file, url}], hint, queuedId?, dateKey? }
// Fotos und Text bleiben bei Fehlern und beim "Neu schätzen" erhalten.
function releasePhotos(state) {
  for (const p of state.photos) URL.revokeObjectURL(p.url);
  state.photos = [];
}

const RETRYABLE = new Set(['offline', 'network', 'overloaded', 'region']);

// Android-App: native Kamera bzw. Galerie. Bei einem Fehler (z. B. Berechtigung verweigert) fällt es auf den normalen Datei-Dialog zurück.
async function pickNative({ camera }, onFiles) {
  try {
    const files = camera ? [await takePhoto()].filter(Boolean) : await pickPhotos({ limit: MAX_PHOTOS });
    if (files.length) onFiles(files);
  } catch (e) {
    toast(String(e?.message ?? '').toLowerCase().includes('denied')
      ? tr('Die Kamera-Berechtigung fehlt. Erlaube sie in den Android-Einstellungen unter Apps → Kalorientracker → Berechtigungen.')
      : tr('Die Kamera konnte nicht geöffnet werden. Es öffnet sich stattdessen die Dateiauswahl.'));
    pickWithInput({ camera }, onFiles);
  }
}

function pickFiles({ camera }, onFiles) {
  if (isNativeApp()) { pickNative({ camera }, onFiles); return; }
  pickWithInput({ camera }, onFiles);
}

function pickWithInput({ camera }, onFiles) {
  const input = el('input', { type: 'file', accept: 'image/*', hidden: true, multiple: !camera });
  if (camera) input.setAttribute('capture', 'environment');
  input.addEventListener('change', () => {
    const files = [...(input.files ?? [])];
    input.remove();
    if (files.length) onFiles(files);
  });
  document.body.append(input);
  input.click();
}

// Speichert Fotos (verkleinert) und Text für später. Wird in der "Wartet auf Auswertung"-Liste auf Heute angezeigt.
async function saveForLater(state) {
  try {
    const blobs = [];
    for (const p of state.photos) blobs.push(await resizeImage(p.file));
    await addQueued({ blobs, hint: state.hint.trim(), dateKey: state.dateKey ?? viewedDateKey(), createdAt: new Date().toISOString() });
  } catch {
    return toast(tr('Speichern für später ist fehlgeschlagen (Speicher voll?).'));
  }
  releasePhotos(state);
  closeSheet();
  toast(tr('Gespeichert. Auswerten kannst du es online auf „Heute“ unter „Wartet auf Auswertung“.'));
  refreshCurrent();
}

function showError(message, state, reason) {
  const canQueue = RETRYABLE.has(reason) && state.queuedId == null && (state.photos.length > 0 || state.hint.trim().length >= 3);
  openSheet(
    el('h1', {}, tr('Auswertung nicht möglich')),
    el('div', { class: 'note bad' }, message),
    el('div', { class: 'actions' },
      el('button', { class: 'btn', onClick: () => { releasePhotos(state); closeSheet(); openMealForm(null, { dateKey: state.dateKey, slot: state.slot, barcode: state.barcode }); } }, tr('Manuell eintragen')),
      el('button', { class: 'primary', onClick: () => run(state) }, tr('Nochmal')),
      canQueue ? el('button', { class: 'btn wide', onClick: () => saveForLater(state) }, tr('Für später speichern (offline-fähig)')) : null,
      el('button', { class: 'btn wide', onClick: () => { releasePhotos(state); closeSheet(); } }, tr('Abbrechen'))));
}

function openScanSheet(state) {
  const full = state.photos.length >= MAX_PHOTOS;
  const offline = navigator.onLine === false;
  const hasInput = () => state.photos.length > 0 || state.hint.trim().length >= 3;

  const hint = el('textarea', { rows: 2, placeholder: tr('z. B. Döner mit Hähnchen, große Portion'), value: state.hint });
  const runBtn = offline && state.queuedId == null
    ? el('button', { class: 'primary', disabled: !hasInput(), onClick: () => saveForLater(state) }, tr('Für später speichern'))
    : el('button', { class: 'primary', disabled: !hasInput(), onClick: () => run(state) }, tr('Auswerten'));
  // Restaurantkette oder bekanntes Produkt: im Netz nach den veröffentlichten Werten suchen statt zu schätzen.
  const canLookup = () => Boolean(state.barcode) || state.hint.trim().length >= 3;
  const lookupBtn = offline ? null : el('button', { class: 'btn wide', disabled: !canLookup(), onClick: () => runLookup(state) }, tr('Im Netz nachschlagen'));
  hint.addEventListener('input', () => {
    state.hint = hint.value;
    runBtn.disabled = !hasInput();
    if (lookupBtn) lookupBtn.disabled = !canLookup();
  });

  const add = (files) => {
    for (const file of files) {
      if (state.photos.length >= MAX_PHOTOS) break;
      state.photos.push({ file, url: URL.createObjectURL(file) });
    }
    openScanSheet(state);
  };

  openSheet(
    el('h1', {}, tr('Essen erfassen')),
    el('div', { class: 'muted', style: 'margin:-8px 4px 12px' },
      tr('Fotografiere die Nährwerttabelle. Gibt es keine (Restaurant, Bäcker), fotografiere das Essen. Dann schätzt die KI. Mehrere Fotos desselben Produkts sind möglich.')),
    offline && state.queuedId == null
      ? el('div', { class: 'note warn' }, tr('Du bist offline. Du kannst die Fotos jetzt speichern und später auswerten lassen.'))
      : null,
    state.photos.length
      ? el('div', { class: 'thumbs' }, ...state.photos.map((p, i) => el('div', { class: 'thumb' },
          el('img', { src: p.url, alt: tr`Foto ${i + 1}` }),
          el('button', {
            'aria-label': tr`Foto ${i + 1} entfernen`,
            onClick: () => { URL.revokeObjectURL(p.url); state.photos.splice(i, 1); openScanSheet(state); },
          }, '×'))))
      : null,
    el('div', { class: 'actions', style: 'margin-top:0' },
      el('button', { class: 'btn', disabled: full, onClick: () => pickFiles({ camera: true }, add) }, state.photos.length ? tr('+ Weiteres Foto') : tr('Foto aufnehmen')),
      el('button', { class: 'btn', disabled: full, onClick: () => pickFiles({ camera: false }, add) }, tr('Aus Galerie'))),
    full ? el('div', { class: 'muted', style: 'margin:0 4px' }, tr`Maximal ${MAX_PHOTOS} Fotos.`) : null,
    el('label', {}, tr('Beschreibung / Hinweis (optional)')),
    hint,
    el('div', { class: 'actions' },
      el('button', { class: 'btn', onClick: () => { releasePhotos(state); closeSheet(); } }, tr('Abbrechen')),
      runBtn,
      lookupBtn),
    lookupBtn ? el('div', { class: 'muted', style: 'margin:0 4px' }, tr('Nachschlagen: Für Konbini-Produkte und Restaurantketten in Japan, Korea und China, z. B. „Lawson Lachs-Onigiri“ oder „全家 饭团“. Sucht die veröffentlichten Werte.')) : null);
  if (state.focusHint) {
    state.focusHint = false;
    hint.focus();
  }
}

async function run(state) {
  const { geminiKey, geminiModel } = await getSettings();
  openSheet(el('h1', {}, tr('Werte werden gelesen …')), el('div', { class: 'muted' }, tr('Das dauert ein paar Sekunden.')));
  const result = await analyzeFood({ files: state.photos.map((p) => p.file), hint: state.hint }, geminiKey, geminiModel || undefined);
  if (!result.ok) return showError(result.error, state, result.reason);
  closeSheet();
  const l = result.label;
  const isEstimate = l.source === 'estimate';
  // Beleg nur, wenn die KI unsicher war: das Foto mit der Tabelle, verkleinert. Scheitert das, geht es ohne weiter.
  const photoFile = l.uncertain?.length ? (state.photos[l.labelPhotoIndex] ?? state.photos[0])?.file : null;
  const labelPhoto = photoFile ? await resizeImage(photoFile, 800, 0.7).catch(() => null) : null;
  openMealForm(l, {
    labelPhoto,
    info: tr`Ausgewertet mit ${result.model} in ${decimal(result.seconds.toFixed(1))} s`,
    estimate: isEstimate ? { confidence: l.confidence, note: l.note, kcalMin: l.kcalMin, kcalMax: l.kcalMax } : null,
    dateKey: state.dateKey,
    slot: state.slot,
    barcode: state.barcode,
    // Fotos bleiben im Speicher, solange das Formular offen ist, damit "Neu schätzen" sie wiederverwenden kann.
    onRefine: isEstimate ? () => openScanSheet(state) : null,
    onSaved: async () => {
      if (state.queuedId != null) await deleteQueued(state.queuedId);
      releasePhotos(state);
      refreshCurrent();
    },
    onCancel: () => releasePhotos(state),
  });
}

// Im Netz nachschlagen (Gemini mit Google-Suche). Ergebnis wie ein Etikett, aber als "aus dem Netz" markiert.
async function runLookup(state) {
  const { geminiKey, geminiModel } = await getSettings();
  if (!geminiKey) return showKeyMissing();
  openSheet(el('h1', {}, tr('Suche im Netz …')), el('div', { class: 'muted' }, tr('Das kann bis zu einer halben Minute dauern.')));
  const result = await lookupOnline({ barcode: state.barcode ?? null, query: state.hint }, geminiKey, geminiModel || undefined);
  if (!result.ok) {
    return openSheet(
      el('h1', {}, result.notFound ? tr('Nichts gefunden') : tr('Nachschlagen nicht möglich')),
      el('div', { class: result.notFound ? 'note warn' : 'note bad' }, result.error),
      el('div', { class: 'actions' },
        el('button', { class: 'btn', onClick: () => { releasePhotos(state); closeSheet(); } }, tr('Abbrechen')),
        el('button', { class: 'primary', onClick: () => openScanSheet(state) }, tr('Foto oder Beschreibung'))));
  }
  closeSheet();
  openMealForm(result.label, {
    info: tr`Nachgeschlagen mit ${result.model} in ${decimal(result.seconds.toFixed(1))} s`,
    web: { sources: result.sources },
    dateKey: state.dateKey,
    slot: state.slot,
    barcode: state.barcode,
    onSaved: async () => { releasePhotos(state); refreshCurrent(); },
    onCancel: () => releasePhotos(state),
  });
  return undefined;
}

// Direkt nachschlagen, ohne vorher den Erfassen-Dialog (z. B. nach einem unbekannten Strichcode).
export function startLookup({ barcode = null, query = '', dateKey = null, slot = null } = {}) {
  return runLookup({ photos: [], hint: query, barcode, dateKey: dateKey ?? undefined, slot: slot ?? undefined });
}

// Ein in der Warteschlange gespeicherter Eintrag wird ausgewertet (online). Erst nach dem Speichern der Mahlzeit verschwindet er.
export function runQueued(item) {
  const photos = item.blobs.map((blob) => ({ file: blob, url: URL.createObjectURL(blob) }));
  return run({ photos, hint: item.hint ?? '', queuedId: item.id, dateKey: item.dateKey });
}

function showKeyMissing() {
  openKeySetup();
}

export async function startScan(initial = null) {
  const { geminiKey } = await getSettings();
  if (!geminiKey) return showKeyMissing();
  return openScanSheet({ photos: initial?.photos ?? [], hint: initial?.hint ?? '', focusHint: Boolean(initial?.focusHint), dateKey: initial?.dateKey ?? undefined, slot: initial?.slot ?? undefined, barcode: initial?.barcode ?? undefined });
}

// Kamera oder Galerie sofort öffnen, danach landen die Fotos im Scan-Dialog.
// Wichtig für iPhone/Safari: pickFiles muss synchron im Tipp laufen, vor jedem await. Den Schlüssel prüft startScan danach.
export function startScanWithPicker({ camera, barcode = null }) {
  pickFiles({ camera }, (files) => startScanWithFiles(files, '', { barcode }));
}

// Ohne Foto: nur beschreiben. Das Textfeld ist sofort aktiv.
export function startDescribe({ dateKey = null, slot = null, barcode = null } = {}) {
  return startScan({ photos: [], hint: '', focusHint: true, dateKey, slot, barcode });
}

// Fotos, die per "Teilen in die App" kamen (oder Text), direkt im Scan-Dialog öffnen.
export async function startScanWithFiles(files, hint = '', extra = {}) {
  const photos = files.slice(0, MAX_PHOTOS).map((file) => ({ file, url: URL.createObjectURL(file) }));
  if (files.length > MAX_PHOTOS) toast(tr`Nur die ersten ${MAX_PHOTOS} Fotos wurden übernommen.`);
  return startScan({ photos, hint, ...extra });
}
