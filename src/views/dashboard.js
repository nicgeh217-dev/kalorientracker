import { el, mount } from '../dom.js';
import { localDateKey } from '../logic.js';
import { listTasks, deleteTask, getSettings, listVitals, listMeals, listWorkouts } from '../db.js';
import { expiredDoneIds } from '../tasks.js';
import { bodySummary, showTomorrow, dueTomorrow, weekLook, nextRedrawAt } from '../dashboard-data.js';
import { enabledMetrics } from '../health-metrics.js';
import { longDate } from '../state.js';
import { showView, currentView } from '../nav.js';
import { addDays } from '../overview.js';
import { formatSleep } from '../vitals.js';
import { bodyTiles } from './today-blocks.js';
import { deadlineRows, tasksBlock } from './tasks-ui.js';
import { calendarClient } from '../native-calendar.js';
import { loadMail, mailBlock } from './mail-ui.js';
import { dayWindow, eventsForDay, eventTime, nextUp } from '../agenda.js';
import { tr, trTitle, LOCALE } from '../i18n.js';

// Übersicht (nur Android-App): ein Blick am Tag auf Termine, Fristen, Aufgaben und Körper.
const num = (n) => n.toLocaleString(LOCALE);
const CALENDAR_WAIT_MS = 1500;
const LATE_FRESH_MS = 10000;

// Kalender-Rohdaten (heute und morgen). Pro Tag läuft höchstens eine Abfrage; jede Antwort wird 10 s gemerkt.
// Kam sie erst nach der Wartezeit, zeichnet sie die Übersicht genau einmal nach, aus dem Merker.
let cached = null; // { todayKey, raw, at }
let inflight = null; // { todayKey, promise, waitedOut }
let generation = 0; // nur die jüngste Darstellung wird angezeigt
let redrawTimer = null;
let tickTimer = null;

function readCalendar(settings, todayKey) {
  const client = calendarClient();
  if (!settings.calendar?.connected || !client.available()) return null;
  if (cached && cached.todayKey === todayKey && Date.now() - cached.at < LATE_FRESH_MS) return { promise: Promise.resolve(cached.raw) };
  if (inflight && inflight.todayKey === todayKey) return inflight;
  const { from, to } = dayWindow(todayKey);
  const query = { todayKey, waitedOut: false };
  query.promise = client.events(from, to).then((raw) => raw ?? [], () => []).then((raw) => {
    cached = { todayKey, raw, at: Date.now() };
    if (inflight === query) inflight = null;
    if (query.waitedOut && currentView() === 'dashboard') renderDashboard();
    return raw;
  });
  inflight = query;
  return query;
}

// Wartet höchstens CALENDAR_WAIT_MS. Danach geht es ohne Termine weiter; die Abfrage zeichnet später nach.
function calendarWithin(query) {
  if (!query) return Promise.resolve([]);
  const timer = new Promise((resolve) => setTimeout(() => { query.waitedOut = true; resolve([]); }, CALENDAR_WAIT_MS));
  return Promise.race([query.promise, timer]);
}

// Von selbst neu zeichnen, wenn sich "Gleich" oder "Morgen" ändert (Terminbeginn, -ende, 18 Uhr, Mitternacht).
// Dazwischen zählt nur der Abstand in "Gleich" jede Minute weiter, ohne alles neu zu laden.
function scheduleRedraw(events, todayKey, card) {
  clearTimeout(redrawTimer);
  clearInterval(tickTimer);
  const now = Date.now();
  redrawTimer = setTimeout(() => { if (currentView() === 'dashboard') renderDashboard(); }, nextRedrawAt(events, now, todayKey) - now + 500);
  if (card) tickTimer = setInterval(() => { const up = nextUp(events, Date.now(), todayKey); if (up) card.replaceWith(card = nextCard(up)); }, 60000);
}

function eventsCard(events, dayKey) {
  if (!events.length) return null;
  return el('div', { class: 'card devents' }, ...events.map((e) => el('div', { class: 'devent' },
    el('span', { class: 'etime' }, eventTime(e, dayKey)), el('span', { class: 'etitle' }, e.title))));
}

function nextCard(up) {
  if (!up) return null;
  const [head, rest] = up.text.split(' · ');
  return el('div', { class: 'card dnext' }, el('b', {}, head), rest ? el('span', {}, ` · ${rest}`) : null);
}

function tomorrowBlock(events, tasks, tomorrowKey) {
  if (!events.length && !tasks.length) return null;
  return el('div', {},
    el('h2', {}, tr('Morgen')),
    eventsCard(events, tomorrowKey),
    tasks.length ? el('div', { class: 'card dtasks' }, ...tasks.map((t) => el('div', { class: 'dtask' }, el('span', { class: 'tt' }, t.title)))) : null);
}

function weekCard(w) {
  if (!w) return null;
  const lines = [
    w.avgKcal != null ? tr`Ø ${num(w.avgKcal)} kcal${w.goal ? tr` (Ziel ${num(w.goal)})` : ''}` : null,
    w.trainDays ? tr`${w.trainDays} von 7 Tagen trainiert` : null,
    w.avgSleepMin != null ? tr`Ø Schlaf ${formatSleep(w.avgSleepMin)}` : null,
  ].filter(Boolean);
  return el('div', { class: 'card dweek' }, el('div', { class: 'muted' }, tr('Letzte 7 Tage')), ...lines.map((l) => el('div', {}, l)));
}

export async function renderDashboard() {
  const root = document.getElementById('view-dashboard');
  const now = new Date();
  const todayKey = localDateKey(now);
  const tomorrowKey = addDays(todayKey, 1);
  const mine = ++generation;
  const settings = await getSettings();
  const calendar = calendarWithin(readCalendar(settings, todayKey));
  // Mails: höchstens so lange warten wie auf den Kalender, sonst erscheint der Block beim nächsten Zeichnen.
  const mailWait = Promise.race([loadMail(settings, now.getTime()).catch(() => null), new Promise((resolve) => setTimeout(() => resolve(null), CALENDAR_WAIT_MS))]);
  const [all, vitals, allMeals, workouts, raw, mail] = await Promise.all([listTasks(), listVitals(), listMeals(), listWorkouts(), calendar, mailWait]);
  // Erledigte nach 30 Tagen aufräumen.
  const expired = new Set(expiredDoneIds(all, Date.now()));
  await Promise.all([...expired].map((id) => deleteTask(id)));
  const tasks = all.filter((t) => !expired.has(t.id));

  const onChange = () => renderDashboard();
  const hidden = settings.calendar?.hidden ?? [];
  const events = eventsForDay(raw, todayKey, hidden);
  const meals = allMeals.filter((m) => m.dateKey === todayKey);
  const day = vitals.find((v) => v.dateKey === todayKey);
  const enabled = enabledMetrics(settings);
  const sum = bodySummary({ meals, goal: settings.calorieGoal, workouts, vitalsDay: day, todayKey });
  const week = weekLook({ meals: allMeals, goal: settings.calorieGoal, workouts, vitals, todayKey, sleepOn: enabled.includes('sleep') });
  const deadlines = deadlineRows({ tasks, todayKey, onChange });
  const agenda = eventsCard(events, todayKey);
  const tomorrow = showTomorrow(now) ? tomorrowBlock(eventsForDay(raw, tomorrowKey, hidden), dueTomorrow(tasks, todayKey), tomorrowKey) : null;

  if (mine !== generation) return; // eine neuere Darstellung läuft schon
  const next = nextCard(nextUp(events, now.getTime(), todayKey));
  scheduleRedraw(events, todayKey, next);
  mount(root,
    el('div', { class: 'dayhead' }, el('div', {}, el('div', { class: 'eyebrow' }, longDate(todayKey)), el('h1', {}, tr('Übersicht')))),
    next,
    el('h2', {}, tr('Heute')),
    agenda, deadlines,
    agenda || deadlines ? null : el('div', { class: 'card muted' }, tr('Heute nichts Festes.')),
    tasksBlock({ tasks, todayKey, onChange }),
    mailBlock(mail),
    tomorrow,
    el('h2', {}, tr('Körper')),
    bodyTiles({ day, vitals, enabled, dateKey: todayKey }),
    el('button', { type: 'button', class: 'card dashbody', 'aria-label': tr('Ernährung von heute öffnen'), onClick: () => showView('today') },
      el('div', {}, el('b', {}, num(sum.kcal)), sum.goal ? tr` von ${num(sum.goal)} kcal gegessen` : tr(' kcal gegessen')),
      el('div', { class: 'muted' }, sum.training.length ? tr`Training: ${sum.training.map(trTitle).join(', ')}` : tr('Heute noch kein Training.'))),
    weekCard(week));
}
