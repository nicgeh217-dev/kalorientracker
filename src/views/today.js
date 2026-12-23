import { el, toast, mount } from '../dom.js';
import { dayTotals, localDateKey } from '../logic.js';
import { suggestAdjustment, currentAge } from '../calorie.js';
import { fastLossCard } from './notes.js';
import { backupReminder } from '../backup.js';
import { pickNotice } from '../notices.js';
import { trackingDays, streak, petLevel, nextLevelAt, accessoriesFor, newUnlocks, petMood, petMessage, daysBetween } from '../pet.js';
import { foxSvg } from './fox.js';
import { openPetIntro, openPetSheet } from './pet-sheet.js';
import { shareBackup } from '../backup-share.js';
import { shouldShowWelcome } from '../welcome.js';
import { restoreFromText } from '../backup-import.js';
import { NUTRIENTS, nutrientTargets } from '../nutrients.js';
import { groupBySlot, SLOTS } from '../slots.js';
import { enableMealDrag } from './meal-drag.js';
import { shiftWeek } from '../week.js';
import { weekStrip } from './week-strip.js';
import { foodIconFor } from '../food-icons.js';
import { foodIconSvg } from './food-icons.js';
import { nutrientTile } from './nutrient-rings.js';
import { takeJustLogged, setJustLogged, takeJustWeighed } from '../state.js';
import { countUp, flyIcon } from './motion.js';
import { openOnlineRestore } from './online-backup-ui.js';
import { openKeySetup } from './key-setup.js';
import { addDays, pickRecent, rollingAverage, fastLossWarning } from '../overview.js';
import {
  mealsForDate, deleteMeal, updateMeal, getSettings, listProducts, replaceAll, listDayStatuses, addMeal, listMeals, getProduct, listQueued, deleteQueued, addQueued, listWeights, saveSettings, listVitals,
} from '../db.js';
import { macroBars, openNutrientSheet, bodyTiles, weekBars } from './today-blocks.js';
import { enabledMetrics } from '../health-metrics.js';
import { showView } from '../nav.js';
import { viewedDateKey, isViewingToday, setViewedDateKey, dayLabel, longDate, timestampFor } from '../state.js';
import { openMealForm } from './meal-form.js';
import { runQueued, startDescribe } from './scan.js';
import { tr, decimal, clock } from '../i18n.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs = {}) => {
  const n = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
};

const R = 92;
const CIRC = 2 * Math.PI * R;

function ring(progress) {
  const s = svg('svg', { viewBox: '0 0 220 220', 'aria-hidden': 'true' });
  const track = svg('circle', { class: 'track', cx: 110, cy: 110, r: R });
  const fg = svg('circle', { class: 'fg', cx: 110, cy: 110, r: R, 'stroke-dasharray': CIRC, 'stroke-dashoffset': CIRC });
  s.append(track, fg);
  // Beim ersten Zeichnen füllt sich der Ring von 0 aus.
  requestAnimationFrame(() => requestAnimationFrame(() => fg.setAttribute('stroke-dashoffset', CIRC * (1 - progress))));
  return s;
}

function go(dateKey) {
  setViewedDateKey(dateKey);
  return renderToday();
}

let queueUrls = [];
let renderSeq = 0; // nur der neueste Aufruf zeichnet, damit schnell aufeinanderfolgende Aufrufe sich nicht überholen
let lastShown = null; // zuletzt gezeigte Zahlen, Startwerte für die Zähl-Animation
let prevTodayCount = null; // für die Kau-Animation, wenn gerade ein Eintrag dazukam
let introOpen = false;
let celebratedLevel = null;

export async function renderToday() {
  const root = document.getElementById('view-today');
  for (const u of queueUrls) URL.revokeObjectURL(u);
  queueUrls = [];
  const seq = ++renderSeq;
  const dateKey = viewedDateKey();
  const isToday = isViewingToday();
  const [settings, meals, everyMeal, queued, weights, products, dayStatuses, vitals] = await Promise.all([
    getSettings(),
    mealsForDate(dateKey),
    listMeals(),
    listQueued(),
    listWeights(),
    listProducts(),
    listDayStatuses(),
    listVitals(),
  ]);
  if (seq !== renderSeq) return;
  const todayKey = localDateKey(new Date());
  const t = dayTotals(meals);
  const goal = settings.calorieGoal;
  const progress = goal ? Math.min(1, t.kcal / goal) : 0;
  const over = goal && t.kcal > goal;
  const centerNum = goal ? Math.abs(goal - t.kcal) : t.kcal;
  const centerUnit = goal ? (over ? tr('kcal drüber') : tr('kcal übrig')) : 'kcal';
  const recent = pickRecent(everyMeal, 6);
  const sickDays = dayStatuses.filter((d) => d.status === 'sick').map((d) => d.dateKey);
  const statusByDay = Object.fromEntries(dayStatuses.map((d) => [d.dateKey, d.status]));
  const countByDay = {};
  for (const m of everyMeal) countByDay[m.dateKey] = (countByDay[m.dateKey] ?? 0) + 1;
  const targets = nutrientTargets({ kcal: goal, proteinGoal: settings.proteinGoal, overrides: settings.targets });
  // Ballaststoffe/Zucker: ältere Einträge haben diese Werte nicht, dann lieber "–" als eine falsche 0.
  const nutrientValue = (id) => ((id === 'fiber' || id === 'sugar') && meals.length && meals.every((m) => m[id] == null) ? null : t[id]);

  // Kalorienrechner: Vorschlag (nur mit Bestätigung) und Warnung bei zu schneller Abnahme
  const lastW = weights.at(-1);
  const avgW = lastW && lastW.date >= addDays(todayKey, -14) ? rollingAverage(weights, 7).at(-1).kg : null;
  const suggestion = isToday ? suggestAdjustment({ settings, avgWeightKg: avgW }) : null;
  const fastLoss = isToday ? fastLossWarning(weights) : null;
  const dataDates = [...everyMeal.map((m) => m.dateKey), ...weights.map((w) => w.date)].sort();
  const reminder = isToday ? backupReminder({
    lastBackupAt: settings.lastBackupAt, snoozedUntil: settings.backupSnoozedUntil,
    firstDataDate: dataDates[0] ?? null, lastDataDate: dataDates.at(-1) ?? null,
  }) : null;
  const notice = pickNotice({ fastLoss, suggestion, backup: reminder });
  const noticeNode = notice
    ? { fastLoss: () => fastLossCard(notice.data), suggestion: () => suggestionCard(notice.data, settings), backup: () => backupCard(notice.data) }[notice.kind]()
    : null;

  // Fuchs-Begleiter (alles aus den Einträgen abgeleitet)
  const petDays = trackingDays(everyMeal);
  const petStreak = streak(petDays, todayKey, sickDays);
  const petTotal = petDays.length;
  const petLvl = petLevel(petTotal);
  const todayCount = everyMeal.filter((m) => m.dateKey === todayKey).length;
  const munch = isToday && prevTodayCount != null && todayCount > prevTodayCount;
  if (isToday) prevTodayCount = todayCount;
  const petCfg = settings.pet;
  const logged = takeJustLogged(); // Name der eben eingetragenen Mahlzeit oder null
  const nod = isToday && takeJustWeighed();
  const before = logged && lastShown?.dateKey === dateKey ? lastShown : { center: 0, eaten: 0, over: false, nutrients: {} };
  let petNode = null;
  if (isToday && !petCfg && !introOpen && !document.querySelector('.sheet')) {
    introOpen = true;
    openPetIntro(petLvl);
  } else if (isToday && petCfg && petCfg.enabled !== false) {
    petNode = petLine({
      cfg: petCfg, chew: munch && !logged, nod, level: petLvl, total: petTotal, streak: petStreak, todayCount, munch, todayKey,
      // Krank-Tage zählen nicht als Pause (die Serie bleibt ja auch bestehen)
      daysSinceLast: petDays.length ? Math.max(0, daysBetween(petDays.at(-1), todayKey) - sickDays.filter((d) => d > petDays.at(-1) && d <= todayKey).length) : null,
      weightToday: weights.some((w) => w.date === todayKey),
    });
    const fresh = newUnlocks(petLvl, petCfg.seenLevel ?? petLvl);
    if (fresh.length && celebratedLevel !== petLvl) {
      celebratedLevel = petLvl;
      saveSettings({ ...settings, pet: { ...petCfg, seenLevel: petLvl } });
      toast(tr`${petCfg.name} hat etwas Neues: ${fresh.map((a) => a.label).join(', ')}.`);
    }
  }

  const bodyTilesNode = bodyTiles({ day: vitals.find((v) => v.dateKey === dateKey), vitals, enabled: enabledMetrics(settings), dateKey });
  const bodyBlock = bodyTilesNode ? el('div', {}, el('h2', {}, tr('Körper')), bodyTilesNode) : null;
  const goToWeek = (n) => { const next = shiftWeek(dateKey, n); return go(next > todayKey ? todayKey : next); };
  mount(root,
    el('div', { class: 'dayhead' },
      el('div', {}, el('div', { class: 'eyebrow' }, longDate(dateKey)), el('h1', {}, dayLabel(dateKey))),
      el('button', { type: 'button', class: 'iconbtn', 'aria-label': tr('Einstellungen'), onClick: () => showView('settings') },
        gearIcon())),
    statusByDay[dateKey] ? el('div', { class: 'daystatus' }, statusByDay[dateKey] === 'sick' ? tr('Krank') : tr('Ruhetag')) : null,
    weekStrip({ selected: dateKey, todayKey, counts: countByDay, statuses: statusByDay, onSelect: go, onShift: goToWeek }),
    isToday && shouldShowWelcome({ products, meals: everyMeal, weights, settings }) ? welcomeCard(settings) : null,
    noticeNode,
    el('h2', {}, tr('Ernährung')),
    el('div', { class: 'card kcalcard' },
      petNode,
      el('div', { class: 'hero2' },
        el('div', { class: `ring${over ? ' over' : ''}` },
          ring(progress),
          el('div', { class: 'center' },
            el('div', { class: 'num' }, String(centerNum)),
            el('div', { class: 'unit' }, centerUnit))),
        el('div', { class: 'hero-side' },
          goal
            ? el('div', { class: 'hs-row' },
                el('div', {}, el('b', {}, String(t.kcal)), tr('gegessen')),
                el('div', {}, el('b', {}, String(goal)), tr('Ziel', 'Karte')))
            : el('div', { class: 'note warn', style: 'margin:0' }, tr('Noch kein Ziel. '),
                el('a', { href: '#', onClick: (e) => { e.preventDefault(); showView('settings'); } }, tr('Jetzt festlegen'))))),
      macroBars({ nutrientValue, targets, onOpen: () => openNutrientSheet({ nutrientValue, targets }) })),
    bodyBlock,
    el('h2', {}, tr('Woche')),
    weekBars({ meals: everyMeal, dateKey, onOpen: () => showView('history') }),
    el('h2', {}, tr('Mahlzeiten')),
    queued.length ? el('h2', {}, tr('Wartet auf Auswertung')) : null,
    ...queued.map(queueCard),
    recent.length ? el('div', { class: 'chips' }, ...recent.map((m) => recentChip(m, dateKey))) : null,
    ...groupBySlot(meals).map((g) => slotSection(g, dateKey)));

  lastShown = { dateKey, over: Boolean(over), center: centerNum, eaten: t.kcal, nutrients: Object.fromEntries(NUTRIENTS.map((n) => [n.id, nutrientValue(n.id) ?? 0])) };
  if (logged) playLogged({ root, logged, before, over: Boolean(over), centerNum, eaten: t.kcal, nutrientValue });
}

// Eintragen-Animation: Symbol fliegt von der Kamera-Taste zum Fuchs, der kaut, Zahlen zählen hoch.
function playLogged({ root, logged, before, over, centerNum, eaten, nutrientValue }) {
  // Wechselt die Einheit (übrig <-> drüber), springt die Zahl direkt, damit nie ein falscher Zwischenwert zur neuen Einheit steht.
  countUp(root.querySelector('.ring .center .num'), centerNum, { from: before.over === over ? before.center : centerNum });
  countUp(root.querySelector('.hs-row b'), eaten, { from: before.eaten });
  root.querySelectorAll('.macro2 .m2n').forEach((node) => {
    const id = node.closest('.macro2').dataset.id;
    const to = nutrientValue(id);
    if (to == null) return;
    const from = before.nutrients[id] ?? 0;
    countUp(node, to, { from, decimals: Number.isInteger(to) ? 0 : 1 });
  });
  const fab = document.getElementById('fab');
  const foxNode = root.querySelector('.pet-fox');
  const goal = foxNode ?? root.querySelector('.ring');
  if (!fab || !goal) return;
  flyIcon(foodIconSvg(foodIconFor(logged), 44), fab.getBoundingClientRect(), goal.getBoundingClientRect()).then(() => {
    const fox = root.querySelector('.pet-fox .fox');
    if (!fox) return;
    fox.classList.add('munch');
    setTimeout(() => fox.classList.remove('munch'), 1900);
  });
}

function slotSection(g, dateKey) {
  return el('div', { class: 'slot', 'data-slot': g.slot },
    el('div', { class: 'slothead' },
      el('h2', {}, g.label),
      g.meals.length ? el('span', { class: 'skcal' }, String(g.kcal), el('small', {}, 'kcal')) : null,
      el('button', { class: 'slotadd', 'aria-label': tr`${g.label} hinzufügen`, onClick: () => startDescribe({ dateKey, slot: g.slot }) }, '+')),
    g.meals.length
      ? el('div', { class: 'card slotlist' }, ...[...g.meals].sort((a, b) => a.timestamp.localeCompare(b.timestamp)).map((m) => mealRow(m, g.slot)))
      : null);
}

function recentChip(m, dateKey) {
  return el('button', {
    onClick: async () => {
      const id = await addMeal({
        timestamp: timestampFor(dateKey), dateKey, productId: m.productId, name: m.name, amount: m.amount,
        kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, fiber: m.fiber ?? null, sugar: m.sugar ?? null,
        ...(m.estimated ? { estimated: true } : {}),
      });
      toast(tr`${m.name} eingetragen`, tr('Rückgängig'), async () => { await deleteMeal(id); renderToday(); });
      setJustLogged(m.name);
      renderToday();
    },
  }, el('b', {}, m.name), el('span', {}, `${m.kcal} kcal`));
}

async function editMeal(m) {
  const product = m.productId != null ? await getProduct(m.productId) : null;
  const prefill = product
    ? { ...product, productId: product.id, amount: m.amount }
    : { name: m.name, basis: 'perServing', servingGrams: null, kcal: m.kcal, protein: m.protein, carbs: m.carbs, fat: m.fat, fiber: m.fiber ?? null, sugar: m.sugar ?? null, amount: { unit: 'servings', value: 1 } };
  openMealForm(prefill, { meal: m });
}

// Zieht man eine Mahlzeit in einen anderen Abschnitt, wird nur ihr Abschnitt geändert (Zeit und Werte bleiben), mit Rückgängig.
async function moveMealToSlot(m, slot) {
  await updateMeal({ ...m, slot });
  renderToday();
  const label = SLOTS.find((s) => s.id === slot)?.label ?? slot;
  toast(tr`${m.name} nach ${label} verschoben`, tr('Rückgängig'), async () => { await updateMeal(m); renderToday(); });
}

function mealRow(m, slot) {
  const time = clock(new Date(m.timestamp));
  const amt = m.amount ? ` · ${decimal(m.amount.value)} ${m.amount.unit === 'g' ? 'g' : '×'}` : '';
  const row = el('button', { class: 'mrow', 'data-slot': slot, 'aria-label': tr`${m.name} bearbeiten`, onClick: () => editMeal(m) },
    el('div', { class: 'mi' }, foodIconSvg(foodIconFor(m.name), 28)),
    el('div', { class: 'mt' }, el('strong', {}, m.name), el('div', { class: 'muted' }, `${time}${amt}`)),
    el('div', { class: 'mk' }, `${m.estimated ? '~' : ''}${m.kcal}`, el('small', {}, 'kcal')));
  enableMealDrag(row, { onDrop: (target) => moveMealToSlot(m, target) });
  return row;
}

function queueCard(item) {
  const url = item.blobs[0] ? URL.createObjectURL(item.blobs[0]) : null;
  if (url) queueUrls.push(url);
  const n = item.blobs.length;
  const what = n ? tr`${n} Foto${n > 1 ? 's' : ''}` : tr('Beschreibung');
  const offline = navigator.onLine === false;
  return el('div', { class: 'card qrow' },
    url ? el('img', { src: url, alt: '' }) : el('div', { class: 'qph' }, '✎'),
    el('div', { class: 'qtxt' },
      el('strong', {}, item.hint ? item.hint : what),
      el('div', { class: 'muted' }, tr`${what} · für ${dayLabel(item.dateKey)}${offline ? ' · offline' : ''}`)),
    el('div', { class: 'xrow' },
      el('button', { class: 'small primary', disabled: offline, onClick: () => runQueued(item) }, tr('Auswerten')),
      el('button', { class: 'x', 'aria-label': tr('Eintrag verwerfen'), onClick: async () => {
        await deleteQueued(item.id);
        renderToday();
        toast(tr('Eintrag verworfen'), tr('Rückgängig'), async () => {
          await addQueued({ blobs: item.blobs, hint: item.hint, dateKey: item.dateKey, createdAt: item.createdAt });
          renderToday();
        });
      } }, '×')));
}

const de1 = (n) => decimal(n);

function suggestionCard(s, settings) {
  const diff = s.weightKg - settings.calcProfile.calcWeightKg;
  const text = s.reason === 'reachedTarget'
    ? tr`Zielgewicht erreicht. Neues Tagesziel zum Halten: ${s.to} kcal (bisher ${s.from}).`
    : tr`Du bist ${de1(Math.abs(Math.round(diff * 10) / 10))} kg ${diff < 0 ? tr('leichter') : tr('schwerer')} als bei der letzten Berechnung, dein Körper braucht dadurch ${diff < 0 ? tr('weniger') : tr('mehr')} Energie. Vorschlag: ${s.from} → ${s.to} kcal pro Tag.`;
  return el('div', { class: 'card suggest' },
    el('b', {}, tr('Tagesziel anpassen?')),
    el('div', { class: 'muted', style: 'margin:4px 0 10px' }, text),
    el('div', { class: 'actions', style: 'margin:0' },
      el('button', { class: 'btn', onClick: async () => {
        await saveSettings({ ...(await getSettings()), suggestionDismissedWeight: s.weightKg });
        renderToday();
      } }, tr('Später')),
      el('button', { class: 'primary', onClick: async () => {
        const fresh = await getSettings();
        await saveSettings({
          ...fresh,
          calorieGoal: s.to,
          suggestionDismissedWeight: null,
          calcProfile: { ...fresh.calcProfile, age: currentAge(fresh.calcProfile), calcDate: localDateKey(new Date()), calcWeightKg: s.weightKg, goal: s.calc.goalId },
        });
        renderToday();
      } }, tr('Übernehmen'))));
}

function welcomeCard(settings) {
  const fileInput = el('input', { type: 'file', accept: 'application/json,.json,text/plain', hidden: true });
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    fileInput.value = '';
    if (!file) return;
    const r = await restoreFromText(await file.text(), replaceAll);
    if (!r.ok) return toast(r.error);
    toast(tr`Sicherung wiederhergestellt: ${r.counts.meals} Mahlzeiten, ${r.counts.weights} Gewichtseinträge.`);
    renderToday();
  });
  return el('div', { class: 'card suggest' },
    el('b', {}, tr('Neu hier oder zurück?')),
    el('div', { class: 'muted', style: 'margin:4px 0 10px' }, tr('Wenn du schon eine Sicherung hast, spiel sie hier ein. Sonst richte zuerst die Foto-Erkennung ein (kostenloser Gemini-Schlüssel) und starte neu.')),
    fileInput,
    el('div', { class: 'actions', style: 'margin:0' },
      el('button', { class: 'primary', onClick: () => fileInput.click() }, tr('Sicherung wiederherstellen')),
      el('button', { class: 'btn', onClick: () => openOnlineRestore({ onDone: renderToday }) }, tr('Aus Online-Sicherung')),
      el('button', { class: 'btn', onClick: () => openKeySetup({ onDone: renderToday }) }, tr('Foto-Erkennung einrichten')),
      el('button', { class: 'btn', onClick: async () => { await saveSettings({ ...(await getSettings()), welcomeDismissed: true }); renderToday(); } }, tr('Neu starten'))));
}

// Zahnrad (Einstellungen). SVG braucht den richtigen Namensraum, sonst bleibt es unsichtbar.
function gearIcon() {
  const svg = new DOMParser().parseFromString('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6"/></svg>', 'image/svg+xml').documentElement;
  return document.importNode(svg, true);
}

function backupCard(r) {
  const text = r.kind === 'never' ? tr('Noch keine Sicherung') : tr`Letzte Sicherung vor ${r.days} Tagen`;
  return el('div', { class: 'card noticebar' },
    el('span', { class: 'ntext' }, text),
    el('button', { class: 'small ghost', onClick: async () => {
      await saveSettings({ ...(await getSettings()), backupSnoozedUntil: addDays(localDateKey(new Date()), 3) });
      renderToday();
    } }, tr('Später')),
    el('button', { class: 'small primary', onClick: async () => {
      const res = await shareBackup();
      if (res !== 'cancelled') { toast(res === 'shared' ? tr('Sicherung geteilt.') : tr('Sicherung heruntergeladen.')); renderToday(); }
    } }, tr('Jetzt sichern')));
}

// Zeile oben in der Kalorien-Karte: Sprechblase als Text, Serie und Fuchs. Details (Stufen, Rekord, Umbenennen) im Dialog.
function petLine({ cfg, chew, nod, level, total, streak: stk, todayCount, daysSinceLast, weightToday, munch, todayKey }) {
  const hour = new Date().getHours();
  const mood = munch ? 'happy' : petMood({ todayCount, hour, daysSinceLast, streakCurrent: stk.current, weightToday });
  const text = munch
    ? tr('Lecker, danke fürs Eintragen.')
    : nod ? tr('Notiert.') : petMessage({ mood, hour, name: cfg.name, streak: stk.current, todayCount, totalDays: total, dateKey: todayKey });
  return el('button', {
    class: 'pet-line',
    'aria-label': tr`${cfg.name} öffnen. ${stk.current} Tage in Folge, Rekord ${stk.best}`,
    onClick: () => openPetSheet({ name: cfg.name, level, total, streak: stk, nextAt: nextLevelAt(total) }),
  },
    el('div', { class: 'pet-text' }, text),
    total > 0
      ? el('div', { class: 'streak' }, el('b', {}, String(stk.current)), el('span', {}, stk.current === 1 ? tr('Tag', 'Serie') : tr('Tage')))
      : null,
    el('div', { class: `pet-fox${nod && !munch ? ' nod' : ''}` }, foxSvg({ mood, accessories: accessoriesFor(level).map((a) => a.id), munch: chew, size: 48 })));
}
