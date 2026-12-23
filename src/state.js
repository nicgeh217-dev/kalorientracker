import { localDateKey } from './logic.js';
import { addDays } from './overview.js';
import { tr, LOCALE } from './i18n.js';

// Welcher Tag gerade angezeigt wird. null = "heute" (folgt dem Datum, auch über Mitternacht).
const state = { dateKey: null };

export const viewedDateKey = () => state.dateKey ?? localDateKey(new Date());
export const isViewingToday = () => viewedDateKey() === localDateKey(new Date());
export function setViewedDateKey(key) {
  const today = localDateKey(new Date());
  state.dateKey = key >= today ? null : key; // Zukunft gibt es nicht
}

export function dayLabel(dateKey) {
  const today = localDateKey(new Date());
  if (dateKey === today) return tr('Heute');
  if (dateKey === addDays(today, -1)) return tr('Gestern');
  if (dateKey === addDays(today, -2)) return tr('Vorgestern');
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { weekday: 'long' });
}

export function longDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' });
}

// Zeitstempel für eine neue Mahlzeit an einem Tag: heute = jetzt, sonst der Tag mit der aktuellen Uhrzeit.
export function timestampFor(dateKey) {
  const now = new Date();
  if (dateKey === localDateKey(now)) return now.toISOString();
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, now.getHours(), now.getMinutes()).toISOString();
}

// Name der gerade eingetragenen Mahlzeit, damit "Heute" die Eintragen-Animation einmal abspielt.
let justLogged = null;
export const setJustLogged = (name) => { justLogged = name; };
export function takeJustLogged() {
  const name = justLogged;
  justLogged = null;
  return name;
}

// Gewicht gerade eingetragen: Der Fuchs nickt beim nächsten Blick auf "Heute" einmal, bei jedem Wert gleich. Danach verfällt es.
const WEIGHED_VALID_MS = 10 * 60 * 1000;
let justWeighedAt = null;
export const setJustWeighed = () => { justWeighedAt = Date.now(); };
export function takeJustWeighed() {
  const fresh = justWeighedAt != null && Date.now() - justWeighedAt < WEIGHED_VALID_MS;
  justWeighedAt = null;
  return fresh;
}

// "Gestern, Samstag, 24. Oktober" bzw. nur "Dienstag, 20. Oktober" (der Wochentag steht schon im langen Datum).
export function dayHeading(dateKey) {
  const today = localDateKey(new Date());
  const named = dateKey <= today && dateKey >= addDays(today, -2);
  return named ? `${dayLabel(dateKey)}, ${longDate(dateKey)}` : longDate(dateKey);
}
