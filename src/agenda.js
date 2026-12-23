import { tr, clock, LANG } from './i18n.js';

// Termine von heute für die Übersicht (nur Android-App). Reine Logik, Zeiten in ms.
// Event: { id, title, begin, end, allDay, calendarId }. Ganztägige Termine liefert Android als UTC-Mitternacht.

const localMidnight = (dateKey, plusDays = 0) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d + plusDays).getTime();
};
const utcKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const hhmm = (ms) => clock(new Date(ms));
// "14:00–15:30". Mit AM/PM kürzer: "2:00–3:30 PM", umbrechen darf es nur hinter dem Strich.
function timeRange(begin, end) {
  const [a, b] = [begin, end].map((ms) => hhmm(ms).replace(/\s/g, '\u00a0'));
  const half = (t) => /\u00a0[ap]m$/i.exec(t)?.[0];
  return `${half(a) && half(a) === half(b) ? a.slice(0, -half(a).length) : a}–${b}`;
}

// Großzügiges Lesefenster (Vortag bis übernächster Tag): Genau gefiltert wird in eventsForDay.
export const dayWindow = (todayKey) => ({ from: localMidnight(todayKey, -1), to: localMidnight(todayKey, 2) });

function isOnDay(e, todayKey) {
  if (e.allDay) {
    const start = utcKey(e.begin);
    return e.end > e.begin ? start <= todayKey && todayKey < utcKey(e.end) : start === todayKey;
  }
  // Ohne Dauer (Erinnerung, Frist als Termin): gehört zu dem Tag, an dem er beginnt.
  if (e.end === e.begin) return e.begin >= localMidnight(todayKey) && e.begin < localMidnight(todayKey, 1);
  return e.begin < localMidnight(todayKey, 1) && e.end > localMidnight(todayKey);
}

// Termine, die heute berühren: Ganztägige zuerst, dann nach Beginn.
export function eventsForDay(events, todayKey, hidden = []) {
  const off = new Set(hidden.map(String));
  return events
    .filter((e) => !off.has(String(e.calendarId)) && isOnDay(e, todayKey))
    .sort((a, b) => (Number(b.allDay) - Number(a.allDay)) || (a.allDay ? 0 : a.begin - b.begin) || a.title.localeCompare(b.title, LANG));
}

// Ganztägig, auch wenn der Termin den Tag nur nach der Uhr abdeckt (z. B. Outlook: 0:00 bis 0:00).
export const isWholeDay = (e, todayKey) => Boolean(e.allDay) || (e.begin <= localMidnight(todayKey) && e.end >= localMidnight(todayKey, 1));

export function eventTime(e, todayKey) {
  if (isWholeDay(e, todayKey)) return tr('ganztägig');
  if (e.end === e.begin) return hhmm(e.begin);
  const startsBefore = e.begin < localMidnight(todayKey);
  const endsAfter = e.end > localMidnight(todayKey, 1);
  if (startsBefore) return tr`bis ${hhmm(e.end)}`;
  if (endsAfter) return tr`ab ${hhmm(e.begin)}`;
  return timeRange(e.begin, e.end);
}

// Abstand bis zum Beginn: "gleich", "in 40 min", "in 2 Std. 10 min".
export function untilText(ms) {
  if (ms < 60000) return tr('gleich');
  const min = Math.ceil(ms / 60000);
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return tr`in ${h} Std.${m ? ` ${m} min` : ''}`;
}

// "Gleich": laufender Termin (der zuerst endende) vor dem nächsten. Ganztägige zählen nicht. null, wenn nichts mehr kommt.
export function nextUp(events, now, todayKey) {
  const timed = events.filter((e) => !isWholeDay(e, todayKey));
  const running = timed.filter((e) => e.begin <= now && now < e.end).sort((a, b) => a.end - b.end)[0];
  if (running) {
    const until = running.end > localMidnight(todayKey, 1) ? '' : tr` · bis ${hhmm(running.end)}`;
    return { kind: 'now', event: running, text: tr`Jetzt: ${running.title}${until}` };
  }
  const next = timed.filter((e) => e.begin > now).sort((a, b) => a.begin - b.begin)[0];
  return next ? { kind: 'next', event: next, text: `${hhmm(next.begin)} ${next.title} · ${untilText(next.begin - now)}` } : null;
}
