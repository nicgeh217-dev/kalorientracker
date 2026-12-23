import { el, openSheet, closeSheet, sheetHead, toast } from '../dom.js';
import { makeTask, visibleOpen, sortOpen, deadlinesSoon, dueLabel, doneRecent, TITLE_MAX, NOTE_MAX } from '../tasks.js';
import { listTasks, addTask, updateTask, deleteTask } from '../db.js';
import { localDateKey } from '../logic.js';
import { addDays } from '../overview.js';
import { tr } from '../i18n.js';

// Aufgaben und Fristen in der Übersicht. onChange zeichnet die Übersicht neu.
// Überfälliges steht neutral da: keine rote Farbe, kein Alarm.

const today = () => localDateKey(new Date());

// Dashboard neu zeichnen. Rückgängig ruft nur das, nie die Gesamtliste: Die soll nicht über einem anderen Blatt wieder aufgehen.
let redrawDashboard = () => {};

// Aufgaben, die gerade abgehakt werden: Steht dieselbe Aufgabe in zwei Zeilen, zählt nur der erste Tipp.
const completing = new Set();
const STRIKE_MS = 400; // so lange bleibt die durchgestrichene Zeile sichtbar

async function complete(task, row, button, onChange) {
  if (completing.has(task.id)) return;
  completing.add(task.id);
  row.classList.add('done');
  try {
    await updateTask({ ...task, done: true, doneAt: Date.now() });
  } catch {
    completing.delete(task.id);
    row.classList.remove('done');
    button.disabled = false;
    toast(tr('Konnte nicht gespeichert werden.'));
    return;
  }
  await new Promise((resolve) => setTimeout(resolve, STRIKE_MS));
  completing.delete(task.id);
  await onChange();
  toast(tr('Aufgabe erledigt'), tr('Rückgängig'), async () => { await updateTask(task); redrawDashboard(); });
}

async function reopen(task, onChange) {
  const { doneAt, ...open } = task;
  await updateTask({ ...open, done: false });
  await onChange();
}

function taskRow(task, todayKey, onChange) {
  const row = el('div', { class: `dtask${task.done ? ' done' : ''}` });
  row.append(
    el('button', {
      type: 'button', class: 'tcheck', 'aria-label': task.done ? tr`${task.title} wieder öffnen` : tr`${task.title} erledigt`,
      onClick: (ev) => {
        ev.currentTarget.disabled = true; // Doppeltipp: nur einmal
        if (task.done) reopen(task, onChange); else complete(task, row, ev.currentTarget, onChange);
      },
    }),
    el('button', { type: 'button', class: 'ttext', onClick: () => openTaskForm(task, onChange) },
      el('span', { class: 'tt' }, task.title),
      task.due && !task.done ? el('span', { class: 'tdue' }, dueLabel(task.due, todayKey)) : null));
  return row;
}

// Fristen der nächsten sieben Tage für den Block "Heute". null, wenn keine anstehen.
export function deadlineRows({ tasks, todayKey, onChange }) {
  const soon = deadlinesSoon(tasks, todayKey);
  return soon.length ? el('div', { class: 'card dtasks' }, ...soon.map((t) => taskRow(t, todayKey, onChange))) : null;
}

export function tasksBlock({ tasks, todayKey, onChange }) {
  redrawDashboard = onChange;
  const { shown, more } = visibleOpen(tasks, todayKey);
  return el('div', {},
    el('h2', {}, tr('Aufgaben')),
    el('div', { class: 'card dtasks' },
      ...(shown.length ? shown.map((t) => taskRow(t, todayKey, onChange)) : [el('div', { class: 'muted' }, tr('Keine offenen Aufgaben.'))]),
      el('div', { class: 'row', style: 'margin-top:8px; justify-content:flex-start; gap:8px' },
        el('button', { type: 'button', class: 'small ghost', onClick: () => openTaskForm(null, onChange) }, tr('+ Neue Aufgabe')),
        more > 0 ? el('button', { type: 'button', class: 'small ghost', onClick: () => openAllTasks(onChange) }, tr`Alle anzeigen (${shown.length + more})`) : null)));
}

// Neue Aufgabe (task = null) oder bearbeiten, mit Löschen und Rückgängig.
export function openTaskForm(task, onChange) {
  const todayKey = today();
  const title = el('input', { value: task?.title ?? '', maxLength: TITLE_MAX, placeholder: tr('z. B. Steuererklärung abgeben'), 'aria-label': tr('Titel der Aufgabe') });
  const note = el('input', { value: task?.note ?? '', maxLength: NOTE_MAX, placeholder: tr('Notiz (optional)'), 'aria-label': tr('Notiz zur Aufgabe') });
  const date = el('input', { type: 'date', 'aria-label': tr('Datum'), value: task?.due ?? '', hidden: true });
  const msg = el('div');
  const tomorrow = addDays(todayKey, 1);
  let choice = !task?.due ? 'none' : task.due === todayKey ? 'today' : task.due === tomorrow ? 'tomorrow' : 'pick';
  const chips = [['today', tr('Heute')], ['tomorrow', tr('Morgen')], ['pick', tr('Datum…')], ['none', tr('Kein Datum')]].map(([id, label]) =>
    el('button', { type: 'button', class: 'chipbtn', 'data-id': id, onClick: () => { choice = id; sync(); if (id === 'pick') date.focus(); } }, label));
  function sync() {
    for (const c of chips) {
      const on = c.dataset.id === choice;
      c.classList.toggle('on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    date.hidden = choice !== 'pick';
  }
  sync();
  const dueValue = () => ({ today: todayKey, tomorrow, pick: date.value || null, none: null })[choice];

  async function save() {
    if (choice === 'pick' && !date.value) return msg.replaceChildren(el('div', { class: 'note bad' }, tr('Bitte ein Datum wählen oder "Kein Datum".')));
    const made = makeTask({ title: title.value, due: dueValue(), note: note.value }, Date.now());
    if (!made) return msg.replaceChildren(el('div', { class: 'note bad' }, tr('Bitte einen Titel eingeben.')));
    if (task) {
      const saved = { ...task, title: made.title, due: made.due };
      delete saved.note;
      if (made.note) saved.note = made.note;
      await updateTask(saved);
    } else {
      await addTask(made);
    }
    closeSheet();
    await onChange();
  }

  openSheet(
    sheetHead(task ? tr('Aufgabe bearbeiten') : tr('Neue Aufgabe')),
    el('label', {}, tr('Titel')), title,
    el('label', {}, tr('Datum')), el('div', { class: 'quick', style: 'flex-wrap:wrap' }, ...chips), date,
    el('label', {}, tr('Notiz')), note,
    msg,
    el('div', { class: 'actions' },
      el('button', { class: 'btn', onClick: closeSheet }, tr('Abbrechen')),
      el('button', { class: 'primary', onClick: save }, tr('Speichern')),
      task ? el('button', {
        class: 'btn danger wide',
        onClick: async () => {
          await deleteTask(task.id);
          closeSheet();
          await onChange();
          toast(tr('Aufgabe gelöscht'), tr('Rückgängig'), async () => { await updateTask(task); redrawDashboard(); });
        },
      }, tr('Löschen')) : null));
  if (!task) title.focus();
}

// Ganze Liste: alle offenen, darunter die Erledigten der letzten 30 Tage. Nach jeder Änderung neu aufgebaut.
export async function openAllTasks(onChange) {
  const todayKey = today();
  const tasks = await listTasks();
  const refresh = async () => { await onChange(); await openAllTasks(onChange); };
  const open = sortOpen(tasks, todayKey);
  const done = doneRecent(tasks);
  openSheet(
    sheetHead(tr('Aufgaben')),
    el('div', { class: 'card dtasks' }, ...(open.length ? open.map((t) => taskRow(t, todayKey, refresh)) : [el('div', { class: 'muted' }, tr('Keine offenen Aufgaben.'))])),
    done.length ? el('h2', {}, tr('Erledigt (letzte 30 Tage)')) : null,
    done.length ? el('div', { class: 'card dtasks' }, ...done.map((t) => taskRow(t, todayKey, refresh))) : null,
    el('div', { class: 'actions' }, el('button', { class: 'primary', onClick: closeSheet }, tr('Fertig'))));
}
