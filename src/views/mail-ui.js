import { el } from '../dom.js';
import { getSettings, saveSettings } from '../db.js';
import { mailClient } from '../native-mail.js';
import { mailRows, mailView } from '../mail.js';
import { tr } from '../i18n.js';

// Einstellungen "Mails" und der Block "Mails" in der Übersicht (nur Android-App).
// Gespeichert wird nur settings.mail = { connected }; Mails selbst nie.

const INTRO = tr('Die App liest nur die Gmail-Benachrichtigungen, die gerade auf dem Handy stehen: Absender, Betreff und Zeit. Sie speichert nichts davon. Öffnest du Gmail, sind sie weg.');

async function saveMail(connected) {
  const s = await getSettings();
  await saveSettings({ ...s, mail: { connected } });
}

export function mailCard(s, rerender, client = mailClient()) {
  const box = el('div');
  if (!client.available()) return box;
  fill(box, s, client, rerender).catch(() => box.replaceChildren(el('h2', {}, tr('Mails')),
    el('div', { class: 'card muted' }, tr('Mail-Einstellungen konnten nicht geladen werden.'))));
  return box;
}

async function fill(box, s, client, rerender) {
  const status = await client.status();
  const view = mailView(status, Boolean(s.mail?.connected));
  if (view === 'hidden') { box.replaceChildren(); return; }
  const head = el('h2', {}, tr('Mails'));
  const wide = 'width:100%;margin-top:12px';
  const disconnect = el('button', { class: 'btn', style: wide, onClick: async () => { await saveMail(false); rerender(); } }, tr('Trennen'));
  const steps = () => [
    el('div', { class: 'muted', style: 'margin-top:12px' }, tr('Ist der Schalter in Android gesperrt: App-Info öffnen, oben rechts ⋮ antippen, „Eingeschränkte Einstellungen zulassen“ wählen, dann hier noch einmal auf den ersten Knopf tippen.')),
    el('button', { class: 'btn', style: wide, onClick: () => client.openAppInfo() }, tr('App-Info öffnen'))];

  if (view === 'connect') {
    box.replaceChildren(head, el('div', { class: 'card' },
      el('div', { class: 'muted' }, INTRO),
      el('button', { class: 'primary', style: wide, onClick: async () => {
        await saveMail(true);
        if (status !== 'ready' && status !== 'waiting') await client.openAccessSettings();
        rerender();
      } }, tr('Gmail-Benachrichtigungen anzeigen'))));
    return;
  }
  if (view === 'noaccess') {
    box.replaceChildren(head, el('div', { class: 'card' },
      el('div', { class: 'muted' }, tr('Android hat den Zugriff auf Benachrichtigungen noch nicht erlaubt. Schalte dort „Kalorientracker“ ein.')),
      el('button', { class: 'primary', style: wide, onClick: () => client.openAccessSettings() }, tr('Zugriff in Android öffnen')),
      ...steps(), disconnect));
    return;
  }
  const text = {
    waiting: tr('Zugriff erlaubt. Android verbindet die App gerade, das kann einen Moment dauern.'),
    nogmail: tr('Gmail ist auf diesem Handy nicht installiert.'),
    connected: tr('Verbunden. Gmail-Benachrichtigungen erscheinen in der Übersicht unter „Aufgaben“.'),
  }[view];
  box.replaceChildren(head, el('div', { class: 'card' },
    el('div', { class: 'muted' }, text),
    el('div', { class: 'muted', style: 'margin-top:8px' }, tr('Den Zugriff selbst nimmst du in den Android-Einstellungen zurück.')),
    disconnect));
}

// Zeilen für die Übersicht laden. null: kein Block (nicht verbunden, kein Zugriff, Dienst nicht gebunden, Fehler).
export async function loadMail(settings, now, client = mailClient()) {
  if (!client.available() || !settings.mail?.connected) return null;
  if (mailView(await client.status(), true) !== 'connected') return null;
  const raw = await client.list();
  if (raw == null) return null;
  const r = mailRows(raw, now);
  return r.rows.length ? r : null;
}

// Block "Mails": Absender fett, Betreff darunter, Zeit rechts. Antippen öffnet genau diese Mail.
export function mailBlock(mail, client = mailClient()) {
  if (!mail) return null;
  return [
    el('h2', {}, tr('Mails')),
    el('div', { class: 'card dmails' },
      ...mail.rows.map((r) => el('button', { type: 'button', class: 'dmail', 'aria-label': tr`Mail von ${r.from} öffnen: ${r.subject}`, onClick: () => client.open(r.key) },
        el('div', { class: 'mtext' }, el('b', {}, r.from), el('div', { class: 'msubject' }, r.subject)),
        el('span', { class: 'mtime' }, r.time))),
      mail.more ? el('div', { class: 'muted', style: 'margin-top:8px' }, tr`und ${mail.more} weitere`) : null),
  ];
}
