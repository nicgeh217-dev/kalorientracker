import { el, mount, segmented } from '../dom.js';
import { showView } from '../nav.js';
import { persistenceStatus } from '../storage-persist.js';
import { MODELS, DEFAULT_MODEL } from '../gemini.js';
import { getSettings, saveSettings, exportAll, replaceAll } from '../db.js';
import { restoreFromText } from '../backup-import.js';
import { shareBackup, downloadBackup } from '../backup-share.js';
import { localDateKey } from '../logic.js';
import { parseIntGoal } from '../goals.js';
import { NUTRIENTS, nutrientTargets } from '../nutrients.js';
import { parseWeight } from '../weight-input.js';
import { minHealthyWeight } from '../calorie.js';
import { openCalculator } from './calculator.js';
import { onlineBackupCard } from './online-backup-ui.js';
import { healthCard } from './health-ui.js';
import { calendarCard } from './calendar-ui.js';
import { mailCard } from './mail-ui.js';
import { updateCard } from './update-ui.js';
import { isNativeApp } from '../native-camera.js';
import { aboutCard } from './about-ui.js';
import { THEMES, themeId, applyTheme } from '../theme.js';
import { tr, decimal, LOCALE, languageChoice, saveLanguageChoice } from '../i18n.js';

// Design-Auswahl: wirkt sofort und wird gleich gespeichert (ohne "Speichern").
function themePicker(current) {
  const wrap = el('div', { class: 'themes' });
  const draw = (sel) => wrap.replaceChildren(...THEMES.map((t) => el('button', {
    type: 'button', class: `themecard${t.id === sel ? ' on' : ''}`, 'data-id': t.id, 'aria-pressed': t.id === sel ? 'true' : 'false',
    style: `--t0:${t.swatch[0]};--t1:${t.swatch[1]};--t2:${t.swatch[2]};--t3:${t.swatch[3]}`,
    onClick: async () => {
      applyTheme(t.id);
      draw(t.id);
      await saveSettings({ ...(await getSettings()), theme: t.id });
    },
  },
    el('div', { class: 'tprev', 'aria-hidden': 'true' }, el('div', { class: 'tcard' }, el('i', { class: 'tring' }),
      el('div', { style: 'flex:1' }, el('div', { class: 'tline' }), el('div', { class: 'tline s', style: 'margin-top:6px' })))),
    el('div', { class: 'tbody' }, el('b', {}, t.label), el('span', {}, t.note)))));
  draw(themeId(current));
  return wrap;
}

// Startbildschirm (nur App): wirkt beim nächsten Öffnen und wird gleich gespeichert.
function startPicker(current) {
  const select = el('select', { 'aria-label': tr('Startbildschirm') },
    el('option', { value: 'dashboard', selected: current !== 'today' }, tr('Übersicht')),
    el('option', { value: 'today', selected: current === 'today' }, tr('Heute')));
  select.addEventListener('input', async () => saveSettings({ ...(await getSettings()), startView: select.value }));
  return el('div', { class: 'card' }, el('div', { class: 'muted', style: 'margin-bottom:8px' }, tr('Womit die App beim Öffnen startet.')), segmented(select));
}

// Sprache: gilt nur auf diesem Gerät und wirkt erst nach dem Neuladen. unsaved() meldet Eingaben, die dabei verloren gingen.
function languagePicker(unsaved, say) {
  const select = el('select', { 'aria-label': tr('Sprache') },
    ...[['auto', tr('Automatisch')], ['de', 'Deutsch'], ['en', 'English']].map(([value, text]) => el('option', { value, selected: value === languageChoice() }, text)));
  const seg = segmented(select);
  select.addEventListener('input', () => {
    const choice = select.value;
    if (choice === languageChoice()) return;
    const go = !unsaved() || confirm(tr('Die App lädt dafür neu. Nicht gespeicherte Eingaben auf dieser Seite gehen verloren. Trotzdem umstellen?'));
    if (go && saveLanguageChoice(choice)) { location.reload(); return; }
    if (go) say(tr('Konnte nicht gespeichert werden.'), 'bad');
    select.value = languageChoice();
    select.dispatchEvent(new Event('input'));
  });
  return el('div', { class: 'card' }, el('div', { class: 'muted', style: 'margin-bottom:8px' }, tr('Automatisch nimmt die Sprache deines Handys. Deine Einträge bleiben, wie sie sind.')), seg);
}

export async function renderSettings() {
  const root = document.getElementById('view-settings');
  const s = await getSettings();
  const persisted = await persistenceStatus();
  const msg = el('div');
  let unsaved = false; // etwas getippt, aber noch nicht gespeichert
  const touched = () => { unsaved = true; };
  const say = (text, kind = 'warn') => msg.replaceChildren(el('div', { class: `note ${kind}` }, text));

  const goal = el('input', { inputMode: 'numeric', placeholder: tr('z. B. 2200'), value: s.calorieGoal ?? '' });
  const petOn = el('input', { type: 'checkbox', checked: s.pet?.enabled !== false });
  petOn.style.cssText = 'width:22px;min-height:22px;height:22px;flex:none';
  const proteinGoal = el('input', { inputMode: 'numeric', placeholder: tr('optional, z. B. 120'), value: s.proteinGoal ?? '' });
  const targetWeight = el('input', { inputMode: 'decimal', placeholder: tr('optional, z. B. 68,5'), value: s.targetWeight == null ? '' : decimal(s.targetWeight) });
  const defaults = nutrientTargets({ kcal: s.calorieGoal, proteinGoal: s.proteinGoal });
  const targetInputs = Object.fromEntries(NUTRIENTS.map((n) => [n.id, el('input', {
    inputMode: 'numeric', 'aria-label': `${n.label} (g)`, value: s.targets?.[n.id] ?? '',
    placeholder: defaults ? String(defaults[n.id]) : tr('Standard'),
  })]));
  const key = el('input', { type: 'password', placeholder: 'AIza …', value: s.geminiKey ?? '', autocomplete: 'off' });
  const known = MODELS.some((m) => m.id === s.geminiModel);
  const model = el('select', {},
    ...MODELS.map((m) => el('option', { value: m.id, selected: (s.geminiModel || DEFAULT_MODEL) === m.id }, m.label)),
    el('option', { value: '__custom', selected: Boolean(s.geminiModel) && !known }, tr('Eigene Modell-ID …')));
  const custom = el('input', { placeholder: tr('z. B. gemini-3.8-flash'), value: !known ? (s.geminiModel ?? '') : '' });
  const syncCustom = () => { custom.hidden = model.value !== '__custom'; };
  model.addEventListener('change', syncCustom);
  syncCustom();

  const toggle = el('button', {
    class: 'small ghost',
    onClick: () => {
      key.type = key.type === 'password' ? 'text' : 'password';
      toggle.textContent = key.type === 'password' ? tr('Anzeigen') : tr('Verbergen');
    },
  }, tr('Anzeigen'));

  const save = el('button', {
    class: 'primary',
    onClick: async () => {
      const g = parseIntGoal(goal.value, { max: 9999 });
      if (!g.ok) return say(tr('Das Kalorienziel muss eine ganze Zahl zwischen 1 und 9999 sein.'), 'bad');
      const pg = parseIntGoal(proteinGoal.value, { max: 500 });
      if (!pg.ok) return say(tr('Das Proteinziel muss eine ganze Zahl zwischen 1 und 500 g sein (oder leer).'), 'bad');
      const tw = targetWeight.value.trim() === '' ? null : parseWeight(targetWeight.value);
      if (targetWeight.value.trim() !== '' && tw == null) return say(tr('Das Zielgewicht muss zwischen 20 und 400 kg liegen, z. B. 68,5 (oder leer).'), 'bad');
      const minW = s.calcProfile?.heightCm ? minHealthyWeight(s.calcProfile.heightCm) : null;
      if (tw != null && minW != null && tw < minW) return say(tr`Ein Zielgewicht unter ${decimal(minW)} kg entspräche einem BMI unter 18,5 (Untergewicht). Bitte wähle ein höheres Ziel.`, 'bad');
      const targets = {};
      for (const n of NUTRIENTS) {
        const r = parseIntGoal(targetInputs[n.id].value, { max: 999 });
        if (!r.ok) return say(tr`${n.label}: bitte eine ganze Zahl zwischen 1 und 999 g eintragen (oder leer lassen).`, 'bad');
        if (r.value != null) targets[n.id] = r.value;
      }
      const chosen = model.value === '__custom' ? custom.value.trim() : model.value;
      if (model.value === '__custom' && !/^[A-Za-z0-9._-]+$/.test(chosen)) {
        return say(tr('Bitte eine gültige Modell-ID eintragen (nur Buchstaben, Zahlen, Punkt, Bindestrich).'), 'bad');
      }
      const fresh = await getSettings();
      const manualChange = fresh.calcProfile && g.value !== fresh.calorieGoal; // eigenes Ziel eingetippt: keine Rechner-Vorschläge mehr
      const petPatch = fresh.pet || !petOn.checked ? { pet: { name: 'Foxi', seenLevel: 0, ...(fresh.pet ?? {}), enabled: petOn.checked } } : {};
      await saveSettings({ ...fresh, ...petPatch, autoGoal: manualChange ? false : fresh.autoGoal, calorieGoal: g.value, proteinGoal: pg.value, targetWeight: tw, targets: Object.keys(targets).length ? targets : undefined, geminiKey: key.value.trim() || null, geminiModel: chosen || null });
      unsaved = false;
      say(tr('Gespeichert.'), 'warn');
    },
  }, tr('Speichern'));

  const shareBtn = el('button', {
    class: 'btn',
    onClick: async () => {
      const r = await shareBackup();
      if (r !== 'cancelled') { say(r === 'shared' ? tr('Sicherung geteilt.') : tr('Sicherung heruntergeladen.'), 'warn'); renderSettings(); }
    },
  }, tr('Sicherung teilen'));
  const exportBtn = el('button', { class: 'btn', onClick: async () => { await downloadBackup(); renderSettings(); } }, tr('Als Datei speichern'));

  const importInput = el('input', { type: 'file', accept: 'application/json,.json,text/plain', hidden: true });
  importInput.addEventListener('change', async () => {
    const file = importInput.files?.[0];
    importInput.value = '';
    if (!file) return;
    const text = await file.text();
    if (!confirm(tr('Alle aktuellen Daten durch die Sicherung ersetzen?'))) return;
    const r = await restoreFromText(text, replaceAll);
    if (!r.ok) return say(r.error, 'bad');
    say(tr`Sicherung wiederhergestellt: ${r.counts.meals} Mahlzeiten, ${r.counts.products} Produkte, ${r.counts.weights} Gewichtseinträge.`, 'warn');
    renderSettings();
  });

  mount(root,
    el('div', { class: 'eyebrow' }, tr('Persönlich')),
    el('h1', {}, tr('Einstellungen')),
    isNativeApp() || location.hostname === 'localhost' ? [el('h2', { style: 'margin-top:8px' }, tr('Design')), themePicker(s.theme), el('h2', {}, tr('Start')), startPicker(s.startView)] : null,
    el('h2', {}, tr('Sprache')), languagePicker(() => unsaved, say),
    el('h2', {}, tr('Ziele')),
    el('div', { class: 'card', onInput: touched },
      el('label', {}, tr('Tägliches Kalorienziel (kcal)')), goal,
      el('button', { class: 'btn', style: 'width:100%;margin-top:8px', onClick: openCalculator }, tr('Kalorienrechner öffnen')),
      calcInfo(s),
      el('label', {}, tr('Tägliches Proteinziel (g, optional)')), proteinGoal,
      el('label', {}, tr('Zielgewicht (kg, optional)')), targetWeight,
      el('details', { class: 'fold' },
        el('summary', {}, tr('Nährstoff-Richtwerte in g (optional)')),
        el('div', { class: 'grid2' }, ...NUTRIENTS.map((n) => el('div', {}, el('label', {}, n.label), targetInputs[n.id]))),
        el('div', { class: 'muted', style: 'margin:6px 4px 0' }, tr('Nur Orientierungswerte, keine Vorgabe. Leer lassen = Standard (grob aus deinem Kalorienziel berechnet).')))),
    el('h2', {}, tr('Foto- und Etikett-KI (Gemini)')),
    el('div', { class: 'card', onInput: touched },
      el('label', { style: 'margin-top:0' }, tr('Gemini-API-Key (nur auf diesem Handy gespeichert)')),
      el('div', { class: 'row' }, key, toggle),
      el('label', {}, tr('Gemini-Modell')), model, custom,
      el('div', { class: 'muted', style: 'margin:6px 4px 0' }, tr('Schnell = kürzere Wartezeit, Genau = liest kleine koreanische, japanische und chinesische Schrift zuverlässiger. Nach jedem Scan siehst du Modell und Dauer.'))),
    msg,
    el('div', { class: 'actions' }, el('div', { class: 'wide', style: 'display:grid' }, save)),
    el('h2', {}, tr('Fuchs')),
    el('div', { class: 'card', onInput: touched },
      el('label', { class: 'checkrow', style: 'margin:0' }, petOn, el('span', {}, tr('Fuchs-Begleiter anzeigen (erinnert freundlich ans Tracken, bewertet nie dein Essen)'))),
      el('div', { class: 'muted', style: 'margin:6px 4px 0' }, tr('Wird mit „Speichern“ übernommen.'))),
    el('h2', {}, tr('Daten')),
    el('div', { class: 'card' },
      el('button', { class: 'btn', style: 'width:100%', onClick: () => showView('products') }, tr('Gespeicherte Produkte verwalten'))),
    el('div', { class: 'card', id: 'backup-card' },
      el('h3', { style: 'margin:0 0 6px;font-size:16px' }, tr('Sicherung')),
      el('div', { class: 'muted' }, tr('Sichert Mahlzeiten, Produkte, Gewicht und Ziele (ohne Gemini-Key). „Sicherung teilen“ öffnet das Teilen-Menü deines Handys, z. B. Google Drive. Beim Import werden alle aktuellen Daten ersetzt.')),
      el('div', { class: 'muted', style: 'margin-top:8px' }, lastBackupText(s.lastBackupAt)),
      el('div', { class: 'muted', style: 'margin-top:8px' }, persistText(persisted)),
      el('div', { class: 'actions' },
        shareBtn,
        exportBtn,
        el('button', { class: 'btn', onClick: () => importInput.click() }, tr('Sicherung importieren')),
        importInput)),
    onlineBackupCard(s, renderSettings),
    healthCard(s, renderSettings),
    calendarCard(s, renderSettings),
    mailCard(s, renderSettings),
    isNativeApp() ? updateCard() : null,
    aboutCard());
}

function calcInfo(s) {
  const p = s.calcProfile;
  if (!p) return el('div', { class: 'muted', style: 'margin:6px 4px 0' }, tr('Eigenes Ziel eintippen oder den Rechner aus Geschlecht, Alter, Größe, Gewicht und Aktivität nutzen.'));
  const when = new Date(p.calcDate + 'T00:00:00').toLocaleDateString(LOCALE);
  return el('div', { class: 'muted', style: 'margin:6px 4px 0' }, s.autoGoal
    ? tr`Berechnet am ${when} bei ${decimal(p.calcWeightKg)} kg. Wenn sich dein Gewicht ändert, schlägt die App ein neues Ziel vor.`
    : tr`Eigenes Ziel (Rechner vom ${when}). Es gibt keine automatischen Vorschläge. Im Rechner kannst du sie wieder einschalten.`);
}

function lastBackupText(iso) {
  if (!iso) return tr('Letzte Sicherung: noch nie.');
  const days = Math.round((Date.now() - new Date(iso).getTime()) / 86400000);
  const when = days <= 0 ? tr('heute') : days === 1 ? tr('gestern') : tr`vor ${days} Tagen`;
  return tr`Letzte Sicherung: ${when} (${new Date(iso).toLocaleDateString(LOCALE)}).`;
}

function persistText(status) {
  const state = { granted: tr('ja'), 'not-granted': tr('nein'), unsupported: tr('unbekannt') }[status];
  return tr`Speicher geschützt: ${state}. Lösche in Chrome nicht „Cookies und Websitedaten“ für diese Seite, sonst gehen die Daten verloren. Mach regelmäßig eine Sicherung.`;
}
