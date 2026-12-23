import { el } from '../dom.js';
import { getSettings, saveSettings } from '../db.js';
import { calendarClient } from '../native-calendar.js';
import { requestWidgetSync } from '../native-widget.js';
import { tr } from '../i18n.js';

// Einstellungen: Kalender verbinden und Kalender für die Übersicht auswählen (nur Android-App).
// Gespeichert wird nur settings.calendar = { connected, hidden }; Termine selbst nie.

const NO_RIGHT = tr('Ohne Kalenderrecht zeigt die Übersicht nur deine Fristen. Du kannst es in den Android-Einstellungen der App erlauben.');

async function saveCalendar(patch) {
  const s = await getSettings();
  await saveSettings({ ...s, calendar: { connected: false, hidden: [], ...(s.calendar ?? {}), ...patch } });
  requestWidgetSync();
}

// Wie healthCard: gibt sofort einen Platzhalter zurück und füllt ihn, sobald klar ist, was geht.
export function calendarCard(s, rerender) {
  const box = el('div');
  const client = calendarClient();
  if (!client.available()) return box;
  fill(box, s, client, rerender).catch(() => box.replaceChildren(el('h2', {}, tr('Kalender')),
    el('div', { class: 'card muted' }, tr('Kalender-Einstellungen konnten nicht geladen werden.'))));
  return box;
}

async function fill(box, s, client, rerender) {
  const msg = el('div');
  // Steht der Hinweis schon da (kein Recht), fragt Android meist nicht mehr: dann nur ein kurzer Satz statt dem Hinweis noch einmal.
  let deniedNote = () => el('div', { class: 'note bad' }, NO_RIGHT);
  const connect = async () => {
    const state = await client.requestPermission();
    if (state === 'granted') {
      await saveCalendar({ connected: true });
      rerender();
    } else {
      msg.replaceChildren(deniedNote());
    }
  };
  const head = el('h2', {}, tr('Kalender'));

  if (!s.calendar?.connected) {
    box.replaceChildren(head, el('div', { class: 'card' },
      el('div', { class: 'muted' }, tr('Zeigt deine Termine von heute in der Übersicht. Die App liest nur, sie ändert nichts.')),
      msg,
      el('button', { class: 'primary', style: 'width:100%;margin-top:12px', onClick: connect }, tr('Kalender verbinden'))));
    return;
  }

  const disconnect = el('button', { class: 'btn', style: 'width:100%;margin-top:12px', onClick: async () => { await saveCalendar({ connected: false }); rerender(); } }, tr('Trennen'));
  if (await client.permission() !== 'granted') {
    deniedNote = () => el('div', { class: 'muted', style: 'margin-top:8px' }, tr('Android fragt nicht mehr nach. Erlaube den Kalender in den App-Einstellungen von Android.'));
    box.replaceChildren(head, el('div', { class: 'card' },
      el('div', { class: 'note bad' }, NO_RIGHT), msg,
      el('button', { class: 'primary', style: 'width:100%;margin-top:12px', onClick: connect }, tr('Erneut erlauben')),
      disconnect));
    return;
  }

  const hidden = new Set(s.calendar.hidden ?? []);
  const calendars = await client.calendars();
  const rows = calendars.map((c) => {
    const box2 = el('input', { type: 'checkbox', checked: !hidden.has(c.id), 'aria-label': c.name });
    box2.style.cssText = 'width:22px;min-height:22px;height:22px;flex:none';
    box2.addEventListener('change', async () => {
      if (box2.checked) hidden.delete(c.id); else hidden.add(c.id);
      await saveCalendar({ hidden: [...hidden] });
    });
    return el('label', { class: 'checkrow', style: 'margin:8px 4px' }, box2,
      el('span', {}, c.name || tr('Kalender'), c.account ? el('span', { class: 'muted' }, ` · ${c.account}`) : null));
  });
  box.replaceChildren(head, el('div', { class: 'card' },
    el('div', { class: 'muted' }, tr('Verbunden. Termine dieser Kalender erscheinen heute in der Übersicht.')),
    ...(rows.length ? rows : [el('div', { class: 'muted', style: 'margin-top:8px' }, tr('Keine Kalender gefunden.'))]),
    disconnect));
}
