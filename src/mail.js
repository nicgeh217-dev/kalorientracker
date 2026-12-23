import { tr, dayMonth, clock } from './i18n.js';
import { localDateKey } from './logic.js';

// Zeilen für den Block "Mails" aus den Gmail-Benachrichtigungen, die gerade auf dem Handy stehen.
// Rohe Einträge kommen vom Plugin (GmailListener): {key, title, text, bigText, when, summary, ongoing, category}.
// Gmail-Systemmeldungen ("Wird gesendet", Fehler) sind laufend oder keine E-Mail-Kategorie und fallen weg.

const MAX_ROWS = 5;

const firstLine = (s) => (typeof s === 'string' ? s.split('\n').map((l) => l.trim()).find(Boolean) ?? '' : '');

// "08:14" für heute, "gestern", sonst "7.12." (Ortszeit).
export function mailTime(when, now) {
  const d = new Date(when);
  const today = new Date(now);
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
  const startYesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1).getTime();
  if (when >= startToday) return clock(d);
  if (when >= startYesterday) return tr('gestern');
  return dayMonth(localDateKey(d));
}

// Höchstens 5 Zeilen, neueste zuerst, ohne Gruppen-Zusammenfassungen und ohne Doppelte. more: wie viele noch fehlen.
export function mailRows(raw, now) {
  const seen = new Set();
  const list = (Array.isArray(raw) ? raw : [])
    .filter((m) => m && !m.summary && !m.ongoing && (m.category == null || m.category === 'email') && m.key != null && !seen.has(m.key) && seen.add(m.key))
    .sort((a, b) => (b.when ?? 0) - (a.when ?? 0))
    .map((m) => ({
      key: String(m.key),
      from: firstLine(m.title) || tr('(unbekannt)'),
      subject: firstLine(m.text) || firstLine(m.bigText) || tr('(kein Betreff)'),
      time: mailTime(Number(m.when) || 0, now),
    }));
  return { rows: list.slice(0, MAX_ROWS), more: Math.max(0, list.length - MAX_ROWS) };
}

// Was Einstellungen zeigen: 'hidden' (Browser, Fehler), 'connect' (noch nicht eingeschaltet), 'noaccess' (eingeschaltet,
// aber Android-Zugriff fehlt), 'waiting' (Android bindet gerade), 'nogmail', 'connected'. Der Block erscheint nur bei 'connected'.
export function mailView(status, connected) {
  if (status === 'off') return 'hidden';
  if (!connected) return 'connect';
  if (status === 'ready') return 'connected';
  return status;
}
