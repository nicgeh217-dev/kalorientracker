import { addDays } from './overview.js';
import { tr, dayMonth, LOCALE } from './i18n.js';

// Aufgaben und Fristen der Übersicht. Eine Frist ist eine Aufgabe mit Datum, kein eigener Typ.
// Reine Logik: Tage kommen als 'YYYY-MM-DD' (Ortszeit) herein, nichts liest die Uhr.

export const TITLE_MAX = 200;
export const NOTE_MAX = 2000;
const DAY_MS = 86400000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Neue Aufgabe ohne id. null, wenn der Titel leer ist.
export function makeTask({ title, due = null, note = '' }, now) {
  const t = String(title ?? '').trim().slice(0, TITLE_MAX);
  if (!t) return null;
  const n = String(note ?? '').trim().slice(0, NOTE_MAX);
  return { title: t, due: typeof due === 'string' && DATE_RE.test(due) ? due : null, done: false, createdAt: now, ...(n ? { note: n } : {}) };
}

// Mit Datum zuerst (aufsteigend, Überfälliges also vorn), danach ohne Datum; jeweils nach Anlage.
const byDue = (a, b) => {
  if (a.due && b.due) return a.due.localeCompare(b.due) || a.createdAt - b.createdAt;
  if (a.due) return -1;
  if (b.due) return 1;
  return a.createdAt - b.createdAt;
};

export const sortOpen = (tasks, todayKey) => tasks.filter((t) => !t.done).sort(byDue);

// Offene mit Datum von heute bis heute + (days - 1).
export function deadlinesSoon(tasks, todayKey, days = 7) {
  const last = addDays(todayKey, days - 1);
  return sortOpen(tasks, todayKey).filter((t) => t.due && t.due >= todayKey && t.due <= last);
}

export function visibleOpen(tasks, todayKey, limit = 5) {
  const all = sortOpen(tasks, todayKey);
  return { shown: all.slice(0, limit), more: Math.max(0, all.length - limit) };
}

export function dueLabel(due, todayKey) {
  if (due < todayKey) return tr('überfällig');
  if (due === todayKey) return tr('heute');
  if (due === addDays(todayKey, 1)) return tr('morgen');
  if (due > addDays(todayKey, 6)) return dayMonth(due);
  const [y, m, d] = due.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { weekday: 'long' });
}

export const doneRecent = (tasks) => tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));

// Erledigte, die länger als `days` Tage zurückliegen. Ohne doneAt und offene Aufgaben nie.
export function expiredDoneIds(tasks, now, days = 30) {
  return tasks.filter((t) => t.done && Number.isFinite(t.doneAt) && t.doneAt < now - days * DAY_MS).map((t) => t.id);
}

// Für das Widget: offene Aufgaben mit Datum bis einschließlich dayKey (Überfälliges zählt mit) und der erste Titel.
export function deadlineSummary(tasks, dayKey) {
  const due = sortOpen(tasks, dayKey).filter((t) => t.due && t.due <= dayKey);
  return { count: due.length, first: due[0]?.title ?? '' };
}
