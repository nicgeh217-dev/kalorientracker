// Termine von heute für die Übersicht (nur Android-App). Reine Logik, Zeiten in ms.
// Event: { id, title, begin, end, allDay, calendarId }. Ganztägige Termine liefert Android als UTC-Mitternacht.

const localMidnight = (dateKey, plusDays = 0) => {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d + plusDays).getTime();
};
const utcKey = (ms) => new Date(ms).toISOString().slice(0, 10);
const hhmm = (ms) => {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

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
    .sort((a, b) => (Number(b.allDay) - Number(a.allDay)) || (a.allDay ? 0 : a.begin - b.begin) || a.title.localeCompare(b.title, 'de'));
}

export function eventTime(e, todayKey) {
  if (e.allDay) return 'ganztägig';
  if (e.end === e.begin) return hhmm(e.begin);
  const startsBefore = e.begin < localMidnight(todayKey);
  const endsAfter = e.end > localMidnight(todayKey, 1);
  // Deckt den ganzen Tag nach der Uhr ab (z. B. Outlook: 0:00 bis 0:00): ganztägig.
  if (e.begin <= localMidnight(todayKey) && e.end >= localMidnight(todayKey, 1)) return 'ganztägig';
  if (startsBefore) return `bis ${hhmm(e.end)}`;
  if (endsAfter) return `ab ${hhmm(e.begin)}`;
  return `${hhmm(e.begin)}–${hhmm(e.end)}`;
}

// Abstand bis zum Beginn: "gleich", "in 40 min", "in 2 Std. 10 min".
export function untilText(ms) {
  if (ms < 60000) return 'gleich';
  const min = Math.ceil(ms / 60000);
  if (min < 60) return `in ${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `in ${h} Std.${m ? ` ${m} min` : ''}`;
}

// "Gleich": laufender Termin (der zuerst endende) vor dem nächsten. Ganztägige zählen nicht. null, wenn nichts mehr kommt.
export function nextUp(events, now, todayKey) {
  const timed = events.filter((e) => eventTime(e, todayKey) !== 'ganztägig');
  const running = timed.filter((e) => e.begin <= now && now < e.end).sort((a, b) => a.end - b.end)[0];
  if (running) {
    const until = running.end > localMidnight(todayKey, 1) ? '' : ` · bis ${hhmm(running.end)}`;
    return { kind: 'now', event: running, text: `Jetzt: ${running.title}${until}` };
  }
  const next = timed.filter((e) => e.begin > now).sort((a, b) => a.begin - b.begin)[0];
  return next ? { kind: 'next', event: next, text: `${hhmm(next.begin)} ${next.title} · ${untilText(next.begin - now)}` } : null;
}
