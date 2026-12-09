import { dayTotals } from './logic.js';
import { visibleFitbitWorkouts, fitbitTrainingDays } from './vitals.js';
import { lastDays } from './week-kcal.js';
import { addDays } from './overview.js';
import { eventTime } from './agenda.js';

// Daten für die Übersicht (nur Android-App). Reine Logik, damit sie testbar bleibt.

// Körper-Karte: gegessene Kalorien von heute, Ziel, und was heute trainiert wurde (App zuerst, dann Fitbit ohne Doppelte).
export function bodySummary({ meals, goal, workouts, vitalsDay, todayKey }) {
  const n = Number(goal);
  const today = workouts.filter((w) => w.dateKey === todayKey && w.sets?.length);
  const fitbit = visibleFitbitWorkouts(vitalsDay?.workouts ?? [], today);
  return { kcal: dayTotals(meals).kcal, goal: n > 0 ? n : null, training: [...today.map((w) => w.title), ...fitbit.map((w) => w.title)] };
}

// Startbildschirm: Die Übersicht gibt es nur in der App. Im Browser startet die App immer auf "Heute",
// ebenso, solange die Willkommenskarte (Sicherung einspielen, einrichten) gebraucht wird: Sie steht nur auf "Heute".
// Ein Tipp aufs Übersicht-Widget (fromWidget) öffnet immer die Übersicht.
export const startViewOf = (settings, native, welcome = false, fromWidget = false) => (native && (fromWidget || (!welcome && settings?.startView !== 'today')) ? 'dashboard' : 'today');

// Block "Morgen" erscheint abends, ab 18 Uhr Ortszeit.
export const showTomorrow = (now) => now.getHours() >= 18;

// Offene Aufgaben mit Datum morgen, in der Reihenfolge ihrer Anlage.
export function dueTomorrow(tasks, todayKey) {
  const tomorrow = addDays(todayKey, 1);
  return tasks.filter((t) => !t.done && t.due === tomorrow).sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
}

// Wochenblick: die 7 Tage vor heute (heute ist noch nicht fertig). null, wenn nichts davon etwas zeigt.
export function weekLook({ meals, goal, workouts, vitals, todayKey, sleepOn }) {
  const keys = new Set(Array.from({ length: 7 }, (_, i) => addDays(todayKey, i - 7)));
  const avgKcal = lastDays(meals, addDays(todayKey, -1)).avg;
  const appDays = workouts.filter((w) => keys.has(w.dateKey) && w.sets?.length).map((w) => w.dateKey);
  const fitDays = fitbitTrainingDays(vitals.filter((v) => keys.has(v.dateKey)), workouts.filter((w) => keys.has(w.dateKey) && w.sets?.length));
  const trainDays = new Set([...appDays, ...fitDays]).size;
  const nights = sleepOn ? vitals.filter((v) => keys.has(v.dateKey) && v.sleepMin > 0) : [];
  const avgSleepMin = nights.length ? Math.round(nights.reduce((sum, v) => sum + v.sleepMin, 0) / nights.length) : null;
  if (avgKcal == null && !trainDays && avgSleepMin == null) return null;
  const n = Number(goal);
  return { avgKcal, goal: n > 0 ? n : null, trainDays, avgSleepMin };
}

// Wann die Übersicht von selbst neu gezeichnet werden muss, damit "Gleich" und "Morgen" stimmen:
// nächster Beginn oder nächstes Ende eines Termins von heute, 18 Uhr ("Morgen"), sonst kurz nach Mitternacht.
export function nextRedrawAt(events, now, todayKey) {
  const [y, m, d] = todayKey.split('-').map(Number);
  const midnight = new Date(y, m - 1, d + 1, 0, 0, 1).getTime();
  const evening = new Date(y, m - 1, d, 18).getTime();
  const times = [midnight, evening];
  for (const e of events) {
    if (eventTime(e, todayKey) === 'ganztägig') continue;
    times.push(e.begin, e.end);
  }
  return Math.min(...times.filter((t) => t > now));
}
