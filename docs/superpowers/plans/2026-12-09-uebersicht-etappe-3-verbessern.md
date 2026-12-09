# Übersicht Etappe 3: Übersicht verbessern — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Die Übersicht der Android-App bekommt "Gleich", den Abendblock "Morgen" und einen Wochenblick, lädt den Kalender ohne zu warten, zeichnet nach Mitternacht neu und behebt die offenen kleinen Fehler aus den Prüfungen von Etappe 1 und 2.

**Architecture:** Alles Rechnen steckt in reinen Funktionen (`src/agenda.js`, `src/dashboard-data.js`, `src/tasks.js`, `src/backup.js`) mit Node-Tests. `src/views/dashboard.js` setzt sie nur zusammen. Kein neuer Java-Code, keine neuen Dateien in `sw.js` ASSETS.

**Tech Stack:** Vanilla JS ES modules, IndexedDB (`src/db.js`), Node test runner (`npm test`), Capacitor 8 (Zweig `native`).

**Spec:** `docs/superpowers/specs/2026-12-09-uebersicht-ausbau-design.md`, Abschnitt "1. Übersicht verbessern (Etappe 3)". Grundlage: `docs/superpowers/specs/2026-12-09-uebersicht-design.md`.

## Global Constraints

- Nur Android-App, plus `localhost` zum Testen. Die PWA im Browser bleibt unverändert.
- Deutsche Texte, neutral, ohne Ausrufezeichen, ohne Rot und ohne Bewertung ("zu viel", Pfeile).
- Tage nach lokaler Zeit (`localDateKey`, `addDays` aus `src/overview.js`). Ganztägige Termine nach UTC-Tag wie in `src/agenda.js`.
- Ein fehlender Teil (kein Kalender, kein Health Connect, kein Ziel) blendet nur seine Zeile aus, nie die ganze Übersicht.
- `sw.js`: `CACHE` von `kalorientracker-v51` auf `kalorientracker-v52`.
- Commits enden mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Gepusht wird nur nach Nics Okay.

## Review Focus

1. **Sommerzeit und Mitternacht:** "in 2 Std. 10 min" über die Zeitumstellung und der Mitternachts-Timer an einem Tag mit 23 oder 25 Stunden. Erwartet: richtige Minuten, neu gezeichnet kurz nach 0:00 Ortszeit.
2. **Termin, der gestern begann und morgen endet:** Er zählt nicht als "Gleich" (er ist für heute "ganztägig"), steht aber in der Liste.
3. **Langsamer Kalender:** Antwortet er erst nach 1,5 s oder gar nicht, erscheint die Übersicht trotzdem, und spätere Termine zeichnen genau einmal nach, ohne Schleife.
4. **Leere Woche:** keine Mahlzeiten, kein Training, kein Schlaf in 7 Tagen. Der Wochenblick fehlt dann ganz, statt "Ø 0 kcal" zu zeigen.
5. **Handbearbeitete Sicherung:** `due: "morgen"` oder fehlendes `createdAt` lässt sich einspielen und zeigt danach weder "undefined.NaN." noch eine springende Reihenfolge.

---

### Task 1: Termin-Logik: "Gleich" und Termine ohne Dauer

**Files:**
- Modify: `src/agenda.js`
- Test: `tests/agenda.test.js`

**Interfaces:**
- Produces: `nextUp(events, now, todayKey) -> { kind: 'now' | 'next', event, text } | null` und `untilText(ms) -> string`. `events` ist schon mit `eventsForDay` gefiltert.

- [ ] **Step 1: Write the failing tests** (Helfer `ev`, `at`, `allDay` gibt es in der Datei schon; `now = at(9, 13, 20)`)

```js
test('untilText: Minuten, Stunden, gleich', () => {
  assert.equal(untilText(30 * 1000), 'gleich');
  assert.equal(untilText(40 * 60000), 'in 40 min');
  assert.equal(untilText(130 * 60000), 'in 2 Std. 10 min');
  assert.equal(untilText(120 * 60000), 'in 2 Std.');
});

test('nextUp: laufender Termin vor dem nächsten, der früher endende gewinnt', () => {
  const list = [ev(1, at(9, 13), at(9, 15)), ev(2, at(9, 12), at(9, 14)), ev(3, at(9, 16), at(9, 17))];
  assert.deepEqual(nextUp(list, at(9, 13, 20), todayKey), { kind: 'now', event: list[1], text: 'Jetzt: T2 · bis 14:00' });
});

test('nextUp: nächster Termin mit Abstand', () => {
  const list = [ev(1, at(9, 9), at(9, 10)), ev(3, at(9, 14), at(9, 15))];
  assert.deepEqual(nextUp(list, at(9, 13, 20), todayKey), { kind: 'next', event: list[1], text: '14:00 T3 · in 40 min' });
});

test('nextUp: ganztägige und den ganzen Tag überdeckende zählen nicht, alles vorbei: null', () => {
  assert.equal(nextUp([allDay(1, 9, 10), ev(2, at(8, 10), at(10, 10)), ev(3, at(9, 8), at(9, 9))], at(9, 13), todayKey), null);
});

test('nextUp: läuft über Mitternacht hinaus: ohne Endzeit', () => {
  const e = ev(1, at(9, 22), at(10, 1));
  assert.equal(nextUp([e], at(9, 23), todayKey).text, 'Jetzt: T1');
});

test('Termin ohne Dauer: gehört zum Tag seines Beginns, zeigt nur die Uhrzeit', () => {
  const zero = ev(1, at(9, 0), at(9, 0));
  assert.deepEqual(eventsForDay([zero], todayKey).map((e) => e.id), ['1']);
  assert.deepEqual(eventsForDay([ev(2, at(10, 0), at(10, 0))], todayKey), []);
  assert.equal(eventTime(ev(3, at(9, 14), at(9, 14)), todayKey), '14:00');
});
```

- [ ] **Step 2: Run** `node --test tests/agenda.test.js`. Expected: FAIL (`nextUp`/`untilText` not exported; zero-length at 0:00 missing).
- [ ] **Step 3: Implement** in `src/agenda.js`:
  - Termin ohne Dauer (`end === begin`, nicht ganztägig): `isOnDay` prüft `begin >= dayStart && begin < dayEnd`, `eventTime` gibt `HH:MM`.
  - `untilText(ms)`: unter 60 s `'gleich'`, unter 60 min `in N min` (aufgerundete Minuten), sonst `in H Std.` plus ` M min`, wenn M > 0.
  - `nextUp`: nur Termine, für die `eventTime` nicht `'ganztägig'` ist. Laufend (`begin <= now < end`): der mit dem kleinsten `end`; Text `Jetzt: <Titel> · bis HH:MM`, ohne ` · bis …`, wenn `end` nach Mitternacht liegt. Sonst der mit dem kleinsten `begin > now`; Text `HH:MM <Titel> · <untilText(begin - now)>`. Sonst `null`.
- [ ] **Step 4: Run** `node --test tests/agenda.test.js`, auch mit `TZ=Asia/Tokyo` und `TZ=America/Los_Angeles`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(native): Übersicht: nächster Termin ("Gleich") und Termine ohne Dauer`

### Task 2: Daten für "Morgen" und den Wochenblick

**Files:**
- Modify: `src/dashboard-data.js`
- Test: `tests/dashboard-data.test.js`

**Interfaces:**
- Consumes: `lastDays` aus `src/week-kcal.js`, `visibleFitbitWorkouts` aus `src/vitals.js`, `addDays` aus `src/overview.js`.
- Produces:
  - `showTomorrow(now: Date) -> boolean` (true ab 18:00 Ortszeit).
  - `dueTomorrow(tasks, todayKey) -> Task[]` (offen, `due === morgen`, nach `createdAt`).
  - `weekLook({ meals, goal, workouts, vitals, todayKey, sleepOn }) -> { avgKcal: number|null, goal: number|null, trainDays: number, avgSleepMin: number|null } | null`. Die 7 Tage sind `todayKey-7 … todayKey-1`.

- [ ] **Step 1: Write the failing tests**

```js
test('showTomorrow: ab 18 Uhr Ortszeit', () => {
  assert.equal(showTomorrow(new Date(2026, 11, 9, 17, 59)), false);
  assert.equal(showTomorrow(new Date(2026, 11, 9, 18, 0)), true);
});

test('dueTomorrow: nur offene mit Datum morgen', () => {
  const t = [{ id: 1, title: 'a', due: '2026-12-10', done: false, createdAt: 2 }, { id: 2, title: 'b', due: '2026-12-10', done: true, createdAt: 1 },
    { id: 3, title: 'c', due: '2026-12-09', done: false, createdAt: 1 }, { id: 4, title: 'd', due: '2026-12-10', done: false, createdAt: 1 }];
  assert.deepEqual(dueTomorrow(t, '2026-12-09').map((x) => x.id), [4, 1]);
});

test('weekLook: Schnitt nur über Tage mit Essen, heute zählt nicht, Trainingstage ohne Doppelte, Schlaf nur wenn an', () => {
  const meals = [{ dateKey: '2026-12-08', kcal: 2000 }, { dateKey: '2026-12-06', kcal: 1800 }, { dateKey: '2026-12-09', kcal: 9999 }];
  const workouts = [{ dateKey: '2026-12-08', title: 'Push', sets: [{}], startedAt: new Date(2026, 11, 8, 18).getTime(), durationMin: 60 }];
  const vitals = [
    { dateKey: '2026-12-08', sleepMin: 420, workouts: [{ title: 'Krafttraining', start: new Date(2026, 11, 8, 18, 5).toISOString(), end: new Date(2026, 11, 8, 18, 55).toISOString() }] },
    { dateKey: '2026-12-07', sleepMin: 440, workouts: [{ title: 'Laufen', start: new Date(2026, 11, 7, 7).toISOString(), end: new Date(2026, 11, 7, 8).toISOString() }] },
  ];
  assert.deepEqual(weekLook({ meals, goal: 2000, workouts, vitals, todayKey: '2026-12-09', sleepOn: true }), { avgKcal: 1900, goal: 2000, trainDays: 2, avgSleepMin: 430 });
  assert.equal(weekLook({ meals, goal: 0, workouts, vitals, todayKey: '2026-12-09', sleepOn: false }).avgSleepMin, null);
  assert.equal(weekLook({ meals, goal: 0, workouts, vitals, todayKey: '2026-12-09', sleepOn: false }).goal, null);
});

test('weekLook: leere Woche ergibt null', () => {
  assert.equal(weekLook({ meals: [], goal: 2000, workouts: [], vitals: [], todayKey: '2026-12-09', sleepOn: true }), null);
});
```

- [ ] **Step 2: Run** `node --test tests/dashboard-data.test.js`. Expected: FAIL (not exported).
- [ ] **Step 3: Implement** the three functions. `avgKcal` = `lastDays(meals, addDays(todayKey, -1)).avg`. Ein Trainingstag hat eine App-Einheit mit Sätzen oder ein sichtbares Fitbit-Training (`visibleFitbitWorkouts(vitalsDay.workouts, appWorkoutsDesTages)`). `avgSleepMin` gerundet über Nächte mit `sleepMin > 0`, nur bei `sleepOn`. `null`, wenn `avgKcal`, `trainDays` und `avgSleepMin` alle leer bzw. 0 sind.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(native): Daten für Morgen-Block und Wochenblick`

### Task 3: Übersicht zusammensetzen: Gleich, Morgen, Wochenblick, Kalender ohne Warten, Mitternacht

**Files:**
- Modify: `src/views/dashboard.js`, `styles-app.css`, `sw.js` (CACHE `v52`)

**Interfaces:**
- Consumes: `nextUp`, `untilText` (Task 1); `showTomorrow`, `dueTomorrow`, `weekLook` (Task 2); `enabledMetrics` aus `src/health-metrics.js` (`sleepOn = enabledMetrics(settings).includes('sleep')`); `listMeals` aus `src/db.js`; `currentView` aus `src/nav.js`.

- [ ] **Step 1: Reihenfolge** wie im Spec: Gleich (eine Zeile `div.card.dnext`, nur wenn `nextUp` nicht null) · h2 Heute (Termine, Fristen) · Aufgaben · h2 Morgen (nur wenn `showTomorrow(now)` und es Termine von morgen [`eventsForDay(raw, addDays(todayKey, 1), hidden)`] oder `dueTomorrow` gibt; Termine wie `eventsCard`, Aufgaben als einfache Zeilen mit Titel, ohne Kreis) · Körper (Kacheln, Kalorienkarte, Wochenblick als `div.card.dweek` mit bis zu drei Zeilen: `Ø 1.950 kcal (Ziel 2.000)` oder ohne Ziel `Ø 1.950 kcal`, `4 von 7 Tagen trainiert`, `Ø Schlaf 7 h 10 min`; Überschrift "Letzte 7 Tage" als `div.muted`).
- [ ] **Step 2: Kalender ohne Warten.** Der Kalender wird zusammen mit den Datenbankabfragen gestartet und höchstens 1,5 s abgewartet (`Promise.race` mit einem Timer). Rohdaten (`client.events(from, to)`) werden einmal gelesen und für heute und morgen gefiltert. Kommt die Antwort später, merkt sich das Modul sie (`{ todayKey, raw, at }`) und ruft `renderDashboard()` genau einmal neu, wenn `currentView() === 'dashboard'`. Der nächste Aufruf nutzt den Merker, wenn er für denselben Tag ist und weniger als 10 s alt, und liest dann nicht erneut. So entsteht keine Schleife.
- [ ] **Step 3: Mitternacht.** Jeder Aufruf setzt einen Timer auf die nächste lokale Mitternacht + 1 s (vorherigen löschen). Er ruft `renderDashboard()`, wenn die Übersicht gerade angezeigt wird. Aus dem Hintergrund zurück zeichnet `refreshCurrent` in `src/app.js` schon neu.
- [ ] **Step 4: Styles** in `styles-app.css`: `.dnext` (eine Zeile, Titel fett, Rest `var(--muted)`), `.dweek` (Zeilen mit `gap: 6px`, `font-variant-numeric: tabular-nums`). Keine roten Farben.
- [ ] **Step 5: Run** `npm test`. Expected: PASS (sw-Test kennt `v52`).
- [ ] **Step 6: Browserprüfung** (preview `app`, 375×812, Service Worker abmelden, Caches löschen, geänderte Dateien mit `cache: 'reload'` holen). Mit nachgestelltem `globalThis.Capacitor` (wie in Etappe 2) prüfen:
  - "Gleich" mit laufendem und mit kommendem Termin.
  - "Morgen" vor und nach 18 Uhr: Uhr per `Date`-Ersatz stellen oder den Block mit Testtermin für morgen prüfen.
  - Wochenblick mit Daten und leer.
  - Kalender, der 3 s braucht: Die Übersicht kommt sofort, die Termine danach, nur ein zusätzliches Neuzeichnen (Zähler der `listEvents`-Aufrufe = 1).
  - Keine Konsolenfehler, Screenshot.
- [ ] **Step 7: Commit** `feat(native): Übersicht mit Gleich, Morgen und Wochenblick, Kalender ohne Warten`

### Task 4: Aufgaben-Fehler aus der Prüfung von Etappe 1

**Files:**
- Modify: `src/tasks.js`, `src/backup.js`, `src/views/tasks-ui.js`
- Test: `tests/tasks.test.js`, `tests/backup.test.js`

**Interfaces:**
- Produces: `NOTE_MAX = 2000` aus `src/tasks.js`. `parseBackup` repariert Aufgaben (ungültiges `due` → `null`, fehlendes oder nicht-numerisches `createdAt` → `0`), statt sie abzulehnen.

- [ ] **Step 1: Write the failing tests**

```js
// tests/tasks.test.js
test('makeTask: Notiz auf 2000 Zeichen gekürzt', () => {
  assert.equal(makeTask({ title: 'a', note: 'x'.repeat(2500) }, 1).note.length, NOTE_MAX);
});
// tests/backup.test.js
test('Aufgaben aus handbearbeiteter Sicherung: ungültiges Datum wird null, fehlendes createdAt wird 0', () => {
  const r = parseBackup(JSON.stringify(buildBackup({ ...data, tasks: [{ id: 1, title: 'a', done: false, due: 'morgen' }] }, now)));
  assert.equal(r.ok, true);
  assert.deepEqual(r.data.tasks[0], { id: 1, title: 'a', done: false, due: null, createdAt: 0 });
});
```

- [ ] **Step 2: Run** both test files. Expected: FAIL.
- [ ] **Step 3: Implement**
  - `NOTE_MAX` in `makeTask`, `maxLength` am Notizfeld.
  - Reparatur in `parseBackup`.
  - In `tasks-ui.js`:
    - **Kein doppeltes Abhaken:** ein Modul-`Set` mit Aufgaben-IDs, die gerade abgehakt werden. Ein zweiter Tipp auf dieselbe Aufgabe in einer anderen Zeile tut nichts.
    - **Durchstreichen sichtbar:** etwa 400 ms nach `row.classList.add('done')` warten, bevor `onChange` läuft.
    - **Schreibfehler:** Wirft `updateTask`, wird der Kreis wieder freigegeben, `done` entfernt und `toast('Konnte nicht gespeichert werden.')` gezeigt.
    - **"Datum…" ohne Datum:** Speichern zeigt `Bitte ein Datum wählen oder "Kein Datum".` als `note bad` und speichert nicht.
- [ ] **Step 4: Run** `npm test`. Expected: PASS. Kurze Browserprüfung: Abhaken zeigt das Durchstreichen; "Datum…" ohne Datum zeigt den Hinweis.
- [ ] **Step 5: Commit** `fix(native): Aufgaben: kein doppeltes Abhaken, sichtbares Durchstreichen, Fehler beim Speichern, Datum nötig, Notizgrenze, Sicherung repariert`

### Task 5: Kalender-Einstellungen aus der Prüfung von Etappe 2

**Files:**
- Modify: `src/views/calendar-ui.js`

- [ ] **Step 1: Reproduce in the browser first** (nachgestelltes `Capacitor`: `checkPermissions` und `requestPermissions` liefern `'denied'`). Auf "Erneut erlauben" tippen und zählen: zwei `.note.bad` in der Karte (erwartet: RED). Dann `getSettings` zum Werfen bringen (`indexedDB` im Test nicht erreichbar, oder `fill` mit einem werfenden `client.calendars` aufrufen) und eine unbehandelte Ablehnung in der Konsole sehen.
- [ ] **Step 2: Implement**
  - Im Zustand "kein Recht" schreibt `connect()` bei `'denied'` nur `Android fragt nicht mehr nach. Erlaube den Kalender in den App-Einstellungen von Android.` in `msg` (einmal, ersetzt statt anhängt) statt `NO_RIGHT` erneut.
  - `fill(...).catch(() => box.replaceChildren(el('h2', {}, 'Kalender'), el('div', { class: 'card muted' }, 'Kalender-Einstellungen konnten nicht geladen werden.')))`.
- [ ] **Step 3: Browser again:** ein `.note.bad`, keine unbehandelte Ablehnung (GREEN). `npm test` PASS.
- [ ] **Step 4: Commit** `fix(native): Kalender-Einstellungen: Hinweis nicht doppelt, Ladefehler abgefangen`
