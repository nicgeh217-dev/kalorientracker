import { el, openSheet, closeSheet, parseNum, segmented, toast } from '../dom.js';
import { gramText, scaleNutrition, checkPlausibility, localDateKey, nutrientsShort, nutrientsLong } from '../logic.js';
import { addProduct, updateProduct, addMeal, updateMeal, deleteMeal, restoreMeal } from '../db.js';
import { viewedDateKey, dayLabel, longDate, timestampFor } from '../state.js';
import { showView, refreshCurrent } from '../nav.js';
import { setJustLogged } from '../state.js';
import { SLOTS, slotForTime } from '../slots.js';
import { defaultAmount, quickAmounts, amountForBasisChange } from '../amount.js';
import { describeUncertain } from '../uncertain.js';
import { tr, decimal } from '../i18n.js';

const FIELDS = [['kcal', tr('Kalorien (kcal)')], ['protein', 'Protein (g)'], ['carbs', tr('Kohlenhydrate (g)')], ['fat', tr('Fett (g)')]];
const EXTRA_FIELDS = [['fiber', tr('Ballaststoffe (g)')], ['sugar', tr('Zucker (g)')]];
const de = (n) => decimal(n);

// prefill: {name, basis, servingGrams, kcal, protein, carbs, fat, fiber?, sugar?, productId?, amount?} oder null (manuell)
// prefill.uncertain: Felder, die die KI nicht sicher lesen konnte (nur frisch nach einem Scan).
// opts: {info?, meal? (Bearbeiten), dateKey?, slot? (Vorauswahl Abschnitt), estimate?, labelPhoto? (Beleg fürs Produkt), web? ({sources}: Werte aus dem Netz), onSaved?, onCancel?, onRefine?}
// Mit Vorgabe (Scan, Produkt, Bearbeiten) zeigt das Formular nur Name, Zusammenfassung und Menge. "Werte bearbeiten" klappt den Rest auf.
export function openMealForm(prefill, opts = {}) {
  const p = prefill ?? {};
  const { info = null, meal = null, estimate = null, onSaved = null, onCancel = null, onRefine = null } = opts;
  const barcode = opts.barcode ?? p.barcode ?? null; // wird mit dem Produkt gespeichert
  const isEstimate = Boolean(estimate || p.estimated || meal?.estimated);
  const marked = new Set(isEstimate ? [] : (p.uncertain ?? [])); // noch nicht geprüfte, unsicher gelesene Felder
  const labelPhoto = opts.labelPhoto ?? p.labelPhoto ?? null;
  const web = opts.web ?? null; // Werte aus dem Netz: vor dem Speichern mit der Packung vergleichen
  const dateKey = opts.dateKey ?? meal?.dateKey ?? viewedDateKey();
  const today = localDateKey(new Date());
  const val = (v) => (v == null ? '' : String(v));
  const inputs = {};
  let issuesShown = false;

  const compact = prefill != null && p.kcal != null;
  const basisUnknown = prefill != null && p.productId == null && p.basis == null && !meal;
  const hasGaps = compact && (FIELDS.slice(1).some(([k]) => p[k] == null) || basisUnknown || marked.size > 0);
  // Rote Markierungen und Fehlertexte erst, wenn etwas vorgegeben war (z. B. nicht erkannte Werte) oder der Nutzer speichern wollte.
  let touched = prefill != null;
  let amountTouched = Boolean(p.amount);
  let programmatic = false;

  const name = el('input', { value: val(p.name), placeholder: tr('z. B. Triangle Kimbap Thunfisch'), 'aria-label': 'Name' });
  const basis = el('select', {},
    el('option', { value: 'perServing', selected: p.basis !== 'per100g', 'data-short': tr('Pro Portion') }, tr('Werte gelten pro Portion / Packung')),
    el('option', { value: 'per100g', selected: p.basis === 'per100g', 'data-short': tr('Pro 100 g') }, tr('Werte gelten pro 100 g')));
  const serving = el('input', { inputMode: 'decimal', value: val(p.servingGrams), placeholder: tr('Gramm pro Portion (falls bekannt)') });
  for (const [k, label] of [...FIELDS, ...EXTRA_FIELDS]) inputs[k] = el('input', { inputMode: 'decimal', value: val(p[k]), 'aria-label': label });

  const start = p.amount ?? defaultAmount({ basis: p.basis, servingGrams: p.servingGrams });
  const amountValue = el('input', { inputMode: 'decimal', value: de(start.value), 'aria-label': tr('Menge') });
  const amountUnit = el('select', {},
    el('option', { value: 'servings', 'data-short': tr('Portion') }, tr('Portion(en) / Packung(en)')),
    el('option', { value: 'g', 'data-short': tr('Gramm') }, tr('Gramm')));
  amountUnit.value = start.unit === 'g' ? 'g' : 'servings';

  const shortSlot = { breakfast: tr('Frühstück'), lunch: tr('Mittag'), dinner: tr('Abend'), snack: 'Snack' };
  const slot = el('select', {}, ...SLOTS.map((s) => el('option', { value: s.id, 'data-short': shortSlot[s.id] }, s.label)));
  slot.value = opts.slot ?? meal?.slot ?? slotForTime(meal?.timestamp ?? timestampFor(dateKey));

  const unsureNote = el('div', { class: 'note warn' });
  const amountHint = el('div', { class: 'note warn', style: 'margin:8px 0 0' });
  const portionHint = el('div', { class: 'muted', style: 'margin:8px 4px 0' });
  const notes = el('div');
  const summary = el('div', { class: 'fsum' });
  const preview = el('div', { class: 'fpreview' });
  const quick = el('div', { class: 'quick' });
  const saveBtn = el('button', { class: 'primary', onClick: onSave }, tr('Speichern'));

  const markable = [['basis', basis], ['servingGrams', serving], ...Object.entries(inputs)];

  const editBox = el('div', {},
    el('label', {}, tr('Nährwerte gelten')), segmented(basis),
    el('label', {}, tr('Gramm pro Portion (optional)')), serving,
    el('div', { class: 'grid2' }, ...[...FIELDS, ...EXTRA_FIELDS].map(([k, label]) => el('div', {}, el('label', {}, label), inputs[k]))));
  editBox.hidden = compact && !hasGaps;
  const editBtn = el('button', { class: 'small ghost', type: 'button', style: 'margin-top:10px' }, '');
  const syncEditBtn = () => { editBtn.textContent = editBox.hidden ? tr('Werte bearbeiten') : tr('Werte ausblenden'); };
  editBtn.addEventListener('click', () => { editBox.hidden = !editBox.hidden; syncEditBtn(); });
  syncEditBtn();

  function read() {
    const product = {
      ...(barcode ? { barcode } : {}),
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
    const amount = { unit: amountUnit.value, value: parseNum(amountValue.value) };
    return { product, amount };
  }

  function validate() {
    const { product, amount } = read();
    const errors = [];
    const issues = [];
    if (!product.name) errors.push(tr('Bitte einen Namen eingeben.'));
    if (product.kcal == null) errors.push(tr('Kalorien fehlen.'));
    if (!amount.value || amount.value <= 0) errors.push(tr('Bitte eine Menge größer als 0 eingeben.'));
    let scaledResult = null;
    if (!errors.length) {
      scaledResult = scaleNutrition(product, amount);
      if (scaledResult.error) {
        errors.push(tr('Für diese Umrechnung brauche ich die Gramm pro Portion. Bitte eintragen oder die Menge in passender Einheit wählen.'));
      }
    }
    if (!isEstimate) { // Schätzungen sind per Definition ungenau: keine zusätzliche Bestätigung nötig
      if (marked.size) issues.push(tr`Noch nicht geprüft: ${describeUncertain(marked)}.`);
      if (web) issues.push(tr('Die Werte stammen aus dem Netz. Vergleiche sie kurz mit der Packung oder Karte.'));
      for (const [k, label] of FIELDS.slice(1)) {
        if (product[k] == null) issues.push(tr`${label.split(' (')[0]} fehlt und zählt als 0.`);
      }
      issues.push(...checkPlausibility(product));
    }
    return { product, amount, errors, issues, scaled: scaledResult && !scaledResult.error ? scaledResult : null };
  }

  function drawQuick() {
    const current = parseNum(amountValue.value);
    quick.replaceChildren(...quickAmounts(amountUnit.value).map((n) => el('button', {
      type: 'button',
      class: `chipbtn${current === n ? ' on' : ''}`,
      onClick: () => { amountTouched = true; amountValue.value = de(n); refresh(); },
    }, de(n))));
  }

  function refresh() {
    issuesShown = false;
    saveBtn.textContent = tr('Speichern');
    for (const [k] of FIELDS) inputs[k].classList.toggle('missing', touched && parseNum(inputs[k].value) == null);
    for (const [k, node] of markable) node.classList.toggle('unsure', marked.has(k));
    unsureNote.hidden = !marked.size;
    if (marked.size) unsureNote.textContent = tr`Bitte prüfen: ${describeUncertain(marked)}. Die KI war sich hier nicht sicher.`;
    const v = validate();
    notes.replaceChildren(...(touched ? v.errors.map((e) => el('div', { class: 'note bad' }, e)) : []));

    const pr = v.product;
    const basisText = pr.basis === 'per100g' ? tr('pro 100 g') : tr('pro Portion');
    summary.textContent = pr.kcal == null ? '' : tr`Nährwerte ${basisText}: ${pr.kcal} kcal · ${nutrientsShort(pr)}`;
    summary.hidden = !compact;

    if (v.scaled) {
      const s = v.scaled;
      preview.replaceChildren(
        el('div', { class: 'num kcalbig' }, `${isEstimate ? '~' : ''}${s.kcal}`, el('small', {}, ' kcal')),
        el('div', { class: 'muted' }, nutrientsLong(s)));
    } else {
      preview.replaceChildren(el('div', { class: 'muted' }, tr('Hier erscheint, was gespeichert wird.')));
    }
    // Werte pro 100 g und die Menge noch auf der Voreinstellung: Erinnerung, damit nicht versehentlich 100 g statt der echten Menge eingetragen werden.
    const showHint = pr.basis === 'per100g' && amountUnit.value === 'g' && !amountTouched;
    amountHint.hidden = !showHint;
    portionHint.hidden = !(pr.basis === 'per100g' && amountUnit.value === 'servings' && pr.servingGrams > 0);
    portionHint.textContent = portionHint.hidden ? '' : tr`1 Portion = ${gramText(pr.servingGrams)} g`;
    if (showHint) amountHint.textContent = tr`Die Nährwerte gelten pro 100 g. Eingetragen sind ${amountValue.value} g. Passe die Menge an, wenn du weniger oder mehr gegessen hast (z. B. 40 g für einen Riegel).`;
    drawQuick();
  }

  async function onSave() {
    touched = true;
    const v = validate();
    if (v.errors.length) {
      editBox.hidden = false;
      syncEditBtn();
      return refresh();
    }
    if (v.issues.length && !issuesShown) {
      issuesShown = true;
      editBox.hidden = false;
      syncEditBtn();
      refresh();
      issuesShown = true; // refresh() setzt zurück, die Bestätigung gilt für diesen Klick
      notes.replaceChildren(...v.issues.map((i) => el('div', { class: 'note warn' }, i)));
      saveBtn.textContent = tr('Trotzdem speichern');
      // Kurz sperren, damit ein Doppeltipp die Warnung nicht überspringt.
      saveBtn.disabled = true;
      setTimeout(() => { saveBtn.disabled = false; }, 800);
      return;
    }
    saveBtn.disabled = true;
    try {
      let productId = p.productId;
      const stored = { ...v.product, ...(isEstimate ? { estimated: true } : {}), ...(labelPhoto ? { labelPhoto } : {}) };
      if (productId != null) await updateProduct({ id: productId, ...stored });
      else productId = await addProduct(stored);
      const data = { productId, name: v.product.name, slot: slot.value, amount: v.amount, ...v.scaled, ...(isEstimate ? { estimated: true } : {}) };
      if (meal) {
        await updateMeal({ ...meal, ...data }); // id, Zeitstempel und Tag bleiben erhalten
      } else {
        await addMeal({ timestamp: timestampFor(dateKey), dateKey, ...data });
      }
      closeSheet();
      if (!meal) setJustLogged(v.product.name); // spielt auf "Heute" die Eintragen-Animation
      showView('today'); // nach dem Speichern immer zu "Heute", dort liegt der neue Eintrag
      await onSaved?.();
    } catch {
      saveBtn.disabled = false;
      notes.replaceChildren(el('div', { class: 'note bad' }, tr('Speichern fehlgeschlagen (Speicher voll?). Bitte erneut versuchen.')));
    }
  }

  async function onDelete() {
    await deleteMeal(meal.id);
    closeSheet();
    await refreshCurrent();
    toast(tr`${meal.name} gelöscht`, tr('Rückgängig'), async () => { await restoreMeal(meal); refreshCurrent(); });
  }

  // Bezugsgröße gewechselt: Menge folgt mit, solange sie unberührt ist (sonst fehlt evtl. die Portionsgröße).
  basis.addEventListener('input', () => {
    const next = amountForBasisChange({
      basis: basis.value, servingGrams: parseNum(serving.value),
      current: { unit: amountUnit.value, value: parseNum(amountValue.value) ?? 1 }, touched: amountTouched,
    });
    if (next.unit !== amountUnit.value || next.value !== parseNum(amountValue.value)) {
      programmatic = true;
      amountUnit.value = next.unit;
      amountValue.value = de(next.value);
      amountUnit.dispatchEvent(new Event('input', { bubbles: true })); // aktualisiert den Segment-Schalter
      programmatic = false;
    }
  });
  amountValue.addEventListener('input', () => { amountTouched = true; });
  amountUnit.addEventListener('input', () => {
    if (!programmatic) {
      amountTouched = true;
      // Beim Einheitenwechsel eine sinnvolle Standardmenge setzen, wenn die alte nicht zur neuen Einheit passt.
      amountValue.value = de(amountUnit.value === 'g' ? 100 : 1);
    }
  });

  // Antippen oder Ändern gilt als geprüft.
  for (const [k, node] of markable) {
    const check = () => { if (marked.delete(k)) refresh(); };
    for (const type of ['focus', 'click', 'input']) node.addEventListener(type, check);
  }
  const all = [name, basis, serving, amountValue, amountUnit, ...Object.values(inputs)];
  for (const i of all) i.addEventListener('input', refresh);

  openSheet(
    el('h1', {}, meal ? tr('Mahlzeit bearbeiten') : prefill ? tr('Mahlzeit prüfen') : tr('Mahlzeit eintragen')),
    dateKey !== today ? el('div', { class: 'note warn', style: 'margin-top:-4px' }, `${meal ? tr('Mahlzeit von') : tr('Wird eingetragen für')} ${dayLabel(dateKey)}, ${longDate(dateKey)}`) : null,
    info ? el('div', { class: 'muted', style: 'margin:-8px 4px 8px' }, info) : null,
    estimate ? estimateBanner(estimate, onRefine) : (isEstimate ? el('div', { class: 'muted', style: 'margin:-8px 4px 8px' }, tr('~ Dieser Eintrag ist eine Schätzung.')) : null),
    unsureNote,
    web ? el('div', { class: 'note warn' }, tr`Aus dem Netz${web.sources.length ? tr` (Quelle: ${web.sources.join(', ')})` : ''}. Vergleiche die Werte mit der Packung oder Karte, bevor du speicherst.`) : null,
    basisUnknown ? el('div', { class: 'note warn' }, tr('Die Bezugsgröße (pro Portion oder pro 100 g) wurde nicht erkannt. Bitte am Etikett prüfen.')) : null,
    el('label', {}, 'Name'), name,
    compact ? summary : null,
    compact ? editBtn : null,
    editBox,
    el('label', {}, tr('Mahlzeit')), segmented(slot),
    el('label', {}, tr('Gegessene Menge')),
    quick,
    amountValue, el('div', { style: 'height:8px' }), segmented(amountUnit),
    amountHint, portionHint,
    preview, notes,
    el('div', { class: 'actions' },
      el('button', { class: 'btn', onClick: () => { onCancel?.(); closeSheet(); } }, tr('Abbrechen')), saveBtn,
      meal ? el('button', { class: 'btn danger wide', onClick: onDelete }, tr('Löschen')) : null));
  refresh();
}

const CONFIDENCE = { high: tr('hohe Sicherheit'), medium: tr('mittlere Sicherheit'), low: tr('geringe Sicherheit, bitte genau prüfen') };

function estimateBanner({ confidence, note, kcalMin, kcalMax }, onRefine) {
  return el('div', { class: `note ${confidence === 'low' ? 'bad' : 'warn'}` },
    el('b', {}, tr`Geschätzt${confidence ? ` (${CONFIDENCE[confidence]})` : ''}`),
    note ? el('div', {}, note) : null,
    kcalMin != null && kcalMax != null ? el('div', {}, tr`Spanne: ${kcalMin}–${kcalMax} kcal. Passe unten die Menge an, wenn du nur einen Teil gegessen hast.`) : null,
    onRefine ? el('button', { class: 'small ghost', style: 'margin-top:10px', onClick: onRefine }, tr('Mit Hinweis neu schätzen')) : null);
}
