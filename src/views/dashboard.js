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

// Übersicht (nur Android-App): ein Blick am Tag auf Fristen, Aufgaben und Körper.
const num = (n) => n.toLocaleString('de-DE');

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

  mount(root,
    el('div', { class: 'dayhead' }, el('div', {}, el('div', { class: 'eyebrow' }, longDate(todayKey)), el('h1', {}, 'Übersicht'))),
    el('h2', {}, 'Heute'),
    deadlineRows({ tasks, todayKey, onChange }) ?? el('div', { class: 'card muted' }, 'Heute nichts Festes.'),
    tasksBlock({ tasks, todayKey, onChange }),
    el('h2', {}, 'Körper'),
    bodyTiles({ day, vitals, enabled: enabledMetrics(settings), dateKey: todayKey }),
    el('button', { type: 'button', class: 'card dashbody', 'aria-label': 'Ernährung von heute öffnen', onClick: () => showView('today') },
      el('div', {}, el('b', {}, num(sum.kcal)), sum.goal ? ` von ${num(sum.goal)} kcal gegessen` : ' kcal gegessen'),
      el('div', { class: 'muted' }, sum.training.length ? `Training: ${sum.training.join(', ')}` : 'Heute noch kein Training.')));
}
