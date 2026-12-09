import { el, mount } from '../dom.js';
import { localDateKey } from '../logic.js';
import { listTasks, deleteTask, getSettings, listVitals, listMeals, listWorkouts } from '../db.js';
import { expiredDoneIds } from '../tasks.js';
import { bodySummary, showTomorrow, dueTomorrow, weekLook } from '../dashboard-data.js';
import { enabledMetrics } from '../health-metrics.js';
import { longDate } from '../state.js';
import { showView, currentView } from '../nav.js';
import { addDays } from '../overview.js';
import { formatSleep } from '../vitals.js';
import { bodyTiles } from './today-blocks.js';
import { deadlineRows, tasksBlock } from './tasks-ui.js';
import { calendarClient } from '../native-calendar.js';
import { dayWindow, eventsForDay, eventTime, nextUp } from '../agenda.js';

// Übersicht (nur Android-App): ein Blick am Tag auf Termine, Fristen, Aufgaben und Körper.
const num = (n) => n.toLocaleString('de-DE');
const CALENDAR_WAIT_MS = 1500;
const LATE_FRESH_MS = 10000;

// Kalender-Rohdaten (heute und morgen). Kommt die Antwort nach der Wartezeit, wird sie hier gemerkt und
// die Übersicht genau einmal neu gezeichnet; der nächste Aufruf nimmt den Merker statt neu zu lesen.
let late = null;
let midnightTimer = null;

function readCalendar(settings, todayKey) {
  const client = calendarClient();
  if (!settings.calendar?.connected || !client.available()) return Promise.resolve([]);
  if (late && late.todayKey === todayKey && Date.now() - late.at < LATE_FRESH_MS) {
    const { raw } = late;
    late = null;
    return Promise.resolve(raw);
  }
  const { from, to } = dayWindow(todayKey);
  return client.events(from, to).then((raw) => raw ?? [], () => []);
}

// Wartet höchstens CALENDAR_WAIT_MS. Danach: ohne Termine weiter, spätere Antwort zeichnet einmal nach.
function calendarWithin(promise, todayKey) {
  let timedOut = false;
  const timer = new Promise((resolve) => setTimeout(() => { timedOut = true; resolve(null); }, CALENDAR_WAIT_MS));
  promise.then((raw) => {
    if (!timedOut) return;
    late = { todayKey, raw, at: Date.now() };
    if (currentView() === 'dashboard') renderDashboard();
  });
  return Promise.race([promise, timer]).then((raw) => raw ?? []);
}

// Kurz nach der nächsten Mitternacht neu zeichnen, wenn die Übersicht offen ist.
function scheduleMidnight(now) {
  clearTimeout(midnightTimer);
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  midnightTimer = setTimeout(() => { if (currentView() === 'dashboard') renderDashboard(); }, next - now);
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
    el('h2', {}, 'Morgen'),
    eventsCard(events, tomorrowKey),
    tasks.length ? el('div', { class: 'card dtasks' }, ...tasks.map((t) => el('div', { class: 'dtask' }, el('span', { class: 'tt' }, t.title)))) : null);
}

function weekCard(w) {
  if (!w) return null;
  const lines = [
    w.avgKcal != null ? `Ø ${num(w.avgKcal)} kcal${w.goal ? ` (Ziel ${num(w.goal)})` : ''}` : null,
    w.trainDays ? `${w.trainDays} von 7 Tagen trainiert` : null,
    w.avgSleepMin != null ? `Ø Schlaf ${formatSleep(w.avgSleepMin)}` : null,
  ].filter(Boolean);
  return el('div', { class: 'card dweek' }, el('div', { class: 'muted' }, 'Letzte 7 Tage'), ...lines.map((l) => el('div', {}, l)));
}

export async function renderDashboard() {
  const root = document.getElementById('view-dashboard');
  const now = new Date();
  const todayKey = localDateKey(now);
  const tomorrowKey = addDays(todayKey, 1);
  scheduleMidnight(now);
  const settings = await getSettings();
  const calendar = calendarWithin(readCalendar(settings, todayKey), todayKey);
  const [all, vitals, allMeals, workouts, raw] = await Promise.all([listTasks(), listVitals(), listMeals(), listWorkouts(), calendar]);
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

  mount(root,
    el('div', { class: 'dayhead' }, el('div', {}, el('div', { class: 'eyebrow' }, longDate(todayKey)), el('h1', {}, 'Übersicht'))),
    nextCard(nextUp(events, now.getTime(), todayKey)),
    el('h2', {}, 'Heute'),
    agenda, deadlines,
    agenda || deadlines ? null : el('div', { class: 'card muted' }, 'Heute nichts Festes.'),
    tasksBlock({ tasks, todayKey, onChange }),
    tomorrow,
    el('h2', {}, 'Körper'),
    bodyTiles({ day, vitals, enabled, dateKey: todayKey }),
    el('button', { type: 'button', class: 'card dashbody', 'aria-label': 'Ernährung von heute öffnen', onClick: () => showView('today') },
      el('div', {}, el('b', {}, num(sum.kcal)), sum.goal ? ` von ${num(sum.goal)} kcal gegessen` : ' kcal gegessen'),
      el('div', { class: 'muted' }, sum.training.length ? `Training: ${sum.training.join(', ')}` : 'Heute noch kein Training.')),
    weekCard(week));
}
