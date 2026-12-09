import { dayTotals } from './logic.js';
import { visibleFitbitWorkouts } from './vitals.js';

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
export const startViewOf = (settings, native, welcome = false) => (native && !welcome && settings?.startView !== 'today' ? 'dashboard' : 'today');
