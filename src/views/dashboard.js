import { el, mount } from '../dom.js';
import { localDateKey } from '../logic.js';
import { listTasks, deleteTask, getSettings, listVitals, mealsForDate, listWorkouts } from '../db.js';
import { expiredDoneIds } from '../tasks.js';
import { bodySummary } from '../dashboard-data.js';
import { enabledMetrics } from '../health-metrics.js';
import { longDate } from '../state.js';
import { showView } from '../nav.js';
import { bodyTiles } from './today-blocks.js';
import { deadlineRows, tasksBlock } from './tasks-ui.js';
import { calendarClient } from '../native-calendar.js';
import { dayWindow, eventsForDay, eventTime } from '../agenda.js';

// Übersicht (nur Android-App): ein Blick am Tag auf Termine, Fristen, Aufgaben und Körper.
const num = (n) => n.toLocaleString('de-DE');

// Termine von heute, frisch aus dem Kalender. Ohne Verbindung, Recht oder bei Fehlern: keine (die Fristen bleiben).
async function todaysEvents(settings, todayKey) {
  const client = calendarClient();
  if (!settings.calendar?.connected || !client.available()) return [];
  const { from, to } = dayWindow(todayKey);
  return eventsForDay((await client.events(from, to)) ?? [], todayKey, settings.calendar.hidden ?? []);
}

function eventsCard(events, todayKey) {
  if (!events.length) return null;
  return el('div', { class: 'card devents' }, ...events.map((e) => el('div', { class: 'devent' },
    el('span', { class: 'etime' }, eventTime(e, todayKey)), el('span', { class: 'etitle' }, e.title))));
}

export async function renderDashboard() {
  const root = document.getElementById('view-dashboard');
  const todayKey = localDateKey(new Date());
  const [all, settings, vitals, meals, workouts] = await Promise.all([listTasks(), getSettings(), listVitals(), mealsForDate(todayKey), listWorkouts()]);
  // Erledigte nach 30 Tagen aufräumen.
  const expired = new Set(expiredDoneIds(all, Date.now()));
  await Promise.all([...expired].map((id) => deleteTask(id)));
  const tasks = all.filter((t) => !expired.has(t.id));

  const onChange = () => renderDashboard();
  const day = vitals.find((v) => v.dateKey === todayKey);
  const sum = bodySummary({ meals, goal: settings.calorieGoal, workouts, vitalsDay: day, todayKey });
  const events = await todaysEvents(settings, todayKey);
  const deadlines = deadlineRows({ tasks, todayKey, onChange });
  const agenda = eventsCard(events, todayKey);

  mount(root,
    el('div', { class: 'dayhead' }, el('div', {}, el('div', { class: 'eyebrow' }, longDate(todayKey)), el('h1', {}, 'Übersicht'))),
    el('h2', {}, 'Heute'),
    agenda, deadlines,
    agenda || deadlines ? null : el('div', { class: 'card muted' }, 'Heute nichts Festes.'),
    tasksBlock({ tasks, todayKey, onChange }),
    el('h2', {}, 'Körper'),
    bodyTiles({ day, vitals, enabled: enabledMetrics(settings), dateKey: todayKey }),
    el('button', { type: 'button', class: 'card dashbody', 'aria-label': 'Ernährung von heute öffnen', onClick: () => showView('today') },
      el('div', {}, el('b', {}, num(sum.kcal)), sum.goal ? ` von ${num(sum.goal)} kcal gegessen` : ' kcal gegessen'),
      el('div', { class: 'muted' }, sum.training.length ? `Training: ${sum.training.join(', ')}` : 'Heute noch kein Training.')));
}
