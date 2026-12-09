# Übersicht, Etappe 1 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Neuer Startbildschirm "Übersicht" mit Fristen, Aufgaben und einer Körper-Kachel (Etappe 1 von 3; Kalender und Nachrichten folgen in eigenen Plänen).

**Architecture:** Reine Logik in `src/tasks.js` und `src/dashboard-data.js` (mit Node-Tests). Neuer IndexedDB-Speicher `tasks` (Version 5), in Sicherung und Online-Sicherung. Zwei neue Ansichtsdateien: `src/views/tasks-ui.js` (Aufgaben, Formular, Gesamtliste) und `src/views/dashboard.js` (die Übersicht selbst, nutzt `bodyTiles` aus `today-blocks.js` wieder).

**Tech Stack:** Vanilla-JS-ES-Module, IndexedDB, Node-Testrunner (`npm test`), Capacitor 8 (keine neuen Plugins).

**Spec:** `docs/superpowers/specs/2026-12-09-uebersicht-design.md`

## Global Constraints
- Keine Bewertung: keine Rotfarben, "überfällig" steht neutral (Farbe `var(--muted)`), kein Alarm.
- Termine gibt es in Etappe 1 nicht. Der Block "Heute" zeigt nur Fristen. Leer: `Heute nichts Festes.`
- Aufgabe = `{ id, title, due: 'YYYY-MM-DD' | null, note?, done: boolean, doneAt?: number, createdAt: number }`. Titel höchstens 200 Zeichen. Eine "Frist" ist eine Aufgabe mit `due`, kein eigener Typ.
- Aufgaben-Block zeigt höchstens 5 offene, "Alle anzeigen" öffnet die ganze Liste in einem Blatt mit `sheetHead` (✕ oben). Erledigte bleiben 30 Tage (`doneAt`), dann werden sie gelöscht.
- Erledigen und Löschen bieten "Rückgängig" per `toast` (wie bei Einheiten). Wiederherstellen mit derselben ID über `updateTask`.
- Tage immer nach Ortszeit (`localDateKey(new Date())`), bei jedem Zeichnen neu berechnet.
- Startbildschirm: Einstellung `settings.startView` ist `'dashboard'` (Standard, auch wenn nichts gesetzt) oder `'today'`.
- Alles, was gespeichert wird, steht in der Sicherung (`buildBackup`/`parseBackup`) und der Online-Sicherung. Sicherungsversion bleibt `2`, `tasks` ist ein optionales Feld.
- Jede neue Datei in `src/` steht im selben Commit in `ASSETS` in `sw.js` (der Test `tests/sw.test.js` prüft das). `CACHE` wird einmal am Ende erhöht (Task 5).
- Texte deutsch, ohne Ausrufezeichen. Commit-Fußzeile: `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Arbeit auf Zweig `native`.
- Entscheidungen dieses Plans (stehen nicht im Spec): Fristen zeigen heute bis heute plus 6 Tage (7 Tage, so bleibt jeder Wochentag eindeutig). Passt das Etikett "Übersicht" in der Leiste nicht in einen Eintrag, heißt der Eintrag "Start" (Task 5).

## Review Focus
- **Titel nur aus Leerzeichen oder sehr lang:** wird nicht gespeichert bzw. auf 200 Zeichen gekürzt. Test in Task 1.
- **Aufgabe von gestern, Mitternacht dazwischen:** bleibt offen und steht oben als "überfällig", verschwindet nie von selbst. Test in Task 1.
- **Erledigte ohne `doneAt` oder offene uralte Aufgaben:** werden beim Aufräumen nie gelöscht, nur erledigte mit `doneAt` älter als 30 Tage. Test in Task 1.
- **Alte Sicherungsdatei ohne `tasks`, oder kaputte `tasks`:** alt ergibt `[]`, kaputt eine klare Fehlermeldung ohne Änderung der Daten. Test in Task 2.
- **Doppeltipp auf den Kreis:** erledigt nur einmal und zeigt einen einzigen Hinweis. Prüfung in Task 4.

---

### Task 1: Reine Logik `src/tasks.js`

**Files:**
- Create: `src/tasks.js`, `tests/tasks.test.js`
- Modify: `sw.js` (ASSETS: `'./src/tasks.js'`)

**Interfaces — Produces** (importiert `addDays` aus `./overview.js`):
- `export const TITLE_MAX = 200`
- `makeTask(input: { title: string, due?: string | null, note?: string }, now: number): Task | null` — ohne `id`. Titel getrimmt und auf `TITLE_MAX` gekürzt; leerer Titel gibt `null`. `due` nur wenn es auf `/^\d{4}-\d{2}-\d{2}$/` passt, sonst `null`. `note` getrimmt, bei leer weggelassen. Ergebnis: `{ title, due, done: false, createdAt: now, ...(note ? { note } : {}) }`.
- `sortOpen(tasks: Task[], todayKey: string): Task[]` — nur offene (`done` falsch). Zuerst die mit Datum aufsteigend (überfällige also vorn), bei gleichem Datum nach `createdAt`; danach die ohne Datum nach `createdAt`.
- `deadlinesSoon(tasks: Task[], todayKey: string, days = 7): Task[]` — offene mit `due` von `todayKey` bis `addDays(todayKey, days - 1)`, sortiert wie `sortOpen`.
- `visibleOpen(tasks: Task[], todayKey: string, limit = 5): { shown: Task[], more: number }` — `sortOpen`, die ersten `limit`, `more` ist der Rest.
- `dueLabel(due: string, todayKey: string): string` — vor heute `'überfällig'`, `'heute'`, `'morgen'`, 2 bis 6 Tage später der ausgeschriebene Wochentag (`toLocaleDateString('de-DE', { weekday: 'long' })`), ab 7 Tagen `'T.M.'` (z. B. `'16.12.'`).
- `doneRecent(tasks: Task[]): Task[]` — erledigte, neueste `doneAt` zuerst.
- `expiredDoneIds(tasks: Task[], now: number, days = 30): number[]` — `id` der erledigten mit `doneAt` und `doneAt < now - days * 86400000`.

- [ ] **Step 1: Failing tests in `tests/tasks.test.js`** (Stil wie `tests/training.test.js`, Heute = `'2026-12-09'`, ein Mittwoch). Hilfsfunktion `T(id, due, extra = {})` baut `{ id, title: 't' + id, due, done: false, createdAt: id, ...extra }`. Tests und Prüfungen:
  - `makeTask: trimmt, kürzt auf 200, lehnt leeren Titel ab`: `makeTask({ title: '   ' }, 1) === null`; `makeTask({ title: ' Steuer ' }, 5)` ist `{ title: 'Steuer', due: null, done: false, createdAt: 5 }`; `makeTask({ title: 'x'.repeat(250) }, 1).title.length === 200`; ungültiges `due: '9.12.'` wird `null`; `note: '  '` fehlt im Ergebnis, `note: ' a '` wird `'a'`.
  - `sortOpen: Datum aufsteigend, überfällig zuerst, ohne Datum zuletzt, Erledigte raus`: Eingabe `[T(1,null), T(2,'2026-12-12'), T(3,'2026-12-08'), T(4,'2026-12-09'), T(5,'2026-12-09'), T(6,null,{done:true})]` ergibt Ids `[3,4,5,2,1]`.
  - `deadlinesSoon: heute bis heute+6, ohne Überfälliges und ohne Datum`: mit Fälligkeiten `2026-12-08`, `2026-12-09`, `2026-12-15`, `2026-12-16`, `null` nur die beiden mittleren (`09` und `15`).
  - `visibleOpen: höchstens fünf, Rest gezählt`: 7 offene ergeben `shown.length === 5`, `more === 2`; 3 offene ergeben `more === 0`.
  - `dueLabel`: `'2026-12-08'` → `'überfällig'`, `'2026-12-09'` → `'heute'`, `'2026-12-10'` → `'morgen'`, `'2026-12-11'` → `'Freitag'`, `'2026-12-15'` → `'Dienstag'`, `'2026-12-16'` → `'16.12.'`.
  - `doneRecent: neueste zuerst`: erledigte mit `doneAt` 10, 30, 20 ergeben Reihenfolge 30, 20, 10; offene fehlen.
  - `expiredDoneIds: nur erledigte mit doneAt älter als 30 Tage`: `now = Date.UTC(2026, 11, 9)`; erledigt vor 31 Tagen → drin; erledigt vor 29 Tagen → nicht; erledigt ohne `doneAt` → nicht; offen mit `createdAt` 0 → nicht.

- [ ] **Step 2: Run** `node --test tests/tasks.test.js` — Erwartet: FAIL (Modul fehlt).
- [ ] **Step 3: Implement `src/tasks.js`** mit den Signaturen oben. Sortierung als ein Vergleich: Datum vorhanden vor Datum fehlt, dann Datum, dann `createdAt`.
- [ ] **Step 4: Add `'./src/tasks.js'` to `ASSETS` in `sw.js`.**
- [ ] **Step 5: Run** `npm test` — Erwartet: alle Tests bestehen.
- [ ] **Step 6: Commit** `feat(native): Aufgaben-Logik (Sortierung, Fristen, Etiketten, Aufräumen)` mit Fußzeile.

---

### Task 2: Speicher `tasks` und Sicherung

**Files:**
- Modify: `src/db.js` (Version 4 auf 5, `STORES`, neue Funktionen, `exportAll`, `replaceAll`), `src/backup.js` (`buildBackup`, `parseBackup`), `src/online-backup.js` (`hasAnyData`)
- Test: `tests/backup.test.js`

**Interfaces — Consumes:** Muster der Speicher `exercises` und `workouts` in `src/db.js`.
**Interfaces — Produces:**
- `listTasks(): Promise<Task[]>`, `addTask(t: Task): Promise<number>` (ohne `id` speichern, neue `id` zurück), `updateTask(t: Task): Promise<void>` (`put`, dient auch als Wiederherstellen), `deleteTask(id: number): Promise<void>`.
- `exportAll()` liefert zusätzlich `tasks`. `buildBackup(data, now)` liefert `tasks: data.tasks ?? []`. `parseBackup` liefert `data.tasks` (`[]` wenn das Feld fehlt).

- [ ] **Step 1: Failing tests in `tests/backup.test.js`** (vorhandenes `data` und `now` nutzen, Stil der `vitals`-Tests):
  - `buildBackup nimmt tasks mit`: `buildBackup({ ...data, tasks: [{ id: 1, title: 'a', due: null, done: false, createdAt: 1 }] }, now).tasks` hat Länge 1; ohne `tasks` im Eingabeobjekt ist es `[]`.
  - `parseBackup: alte Datei ohne tasks ergibt []`: `parseBackup(JSON.stringify(buildBackup(data, now))).data.tasks` deep-equal `[]`; Round-Trip mit einer Aufgabe liefert dieselbe Aufgabe.
  - `parseBackup: kaputte tasks werden abgelehnt` für `tasks` gleich `{}`, `[{ done: false }]` (Titel fehlt), `[{ title: 'a', done: 'ja' }]`, `[{ title: 'a', done: false, due: 5 }]`, `[null]`: jeweils `ok === false` mit `error` als nichtleerer Text.
  - `dataFingerprint ändert sich mit einer Aufgabe` (aus `src/online-backup.js` exportiert): Fingerabdruck von `data` und von `{ ...data, tasks: [eine Aufgabe] }` sind verschieden.
- [ ] **Step 2: Run** `node --test tests/backup.test.js` — Erwartet: FAIL.
- [ ] **Step 3: `src/backup.js`:** `buildBackup` ergänzt `tasks`; `parseBackup` prüft `tasks` wie `vitals` (Feld muss Array sein, Fehler `Feld "tasks" fehlt oder ist ungültig.`) und jede Aufgabe (Objekt, `title` String, `done` Boolean, `due` `null` oder String, sonst Fehler `Eine Aufgabe in der Datei ist ungültig.`); Rückgabe-`data` enthält `tasks`.
- [ ] **Step 4: `src/online-backup.js`:** `hasAnyData` zählt auch `d.tasks?.length`.
- [ ] **Step 5: `src/db.js`:** `STORES` um `'tasks'`; `indexedDB.open(DB_NAME, 5)`; in `onupgradeneeded` ein Block `if (e.oldVersion < 5)` mit `db.createObjectStore('tasks', { keyPath: 'id', autoIncrement: true })` (Kommentar: Aufgaben und Fristen der Übersicht); die vier Funktionen nach dem Muster von `addExercise`/`updateExercise`/`deleteExercise`; `exportAll` und `replaceAll` (`for (const t of data.tasks ?? []) tx.objectStore('tasks').put(t)`) ergänzen.
- [ ] **Step 6: Run** `npm test` — Erwartet: alle Tests bestehen.
- [ ] **Step 7: Prüfen im Browser** (`preview_start` Name `app`; vorher in der Konsole Service Worker abmelden und Caches löschen, dann neu laden): per `javascript_tool` `const db = await import('/src/db.js')`; `addTask`, `listTasks`, `updateTask`, `deleteTask` nacheinander aufrufen und die Ergebnisse prüfen; `exportAll()` enthält `tasks`. Erwartet: keine Fehler in `read_console_messages`.
- [ ] **Step 8: Commit** `feat(native): Speicher für Aufgaben (Datenbank 5) und Sicherung` mit Fußzeile.

---

### Task 3: Daten für die Übersicht `src/dashboard-data.js`

**Files:**
- Create: `src/dashboard-data.js`, `tests/dashboard-data.test.js`
- Modify: `sw.js` (ASSETS: `'./src/dashboard-data.js'`)

**Interfaces — Consumes:** `dayTotals` aus `./logic.js`, `visibleFitbitWorkouts` aus `./vitals.js`.
**Interfaces — Produces:**
- `bodySummary({ meals, goal, workouts, vitalsDay, todayKey }): { kcal: number, goal: number | null, training: string[] }` — `meals`: nur Mahlzeiten von heute; `kcal = dayTotals(meals).kcal`; `goal` als positive Zahl oder `null` (Strings wie `'2100'` werden zur Zahl, `0`/`''`/`undefined` zu `null`); `training`: Titel der App-Einheiten von heute mit mindestens einem Satz, danach die Titel der Fitbit-Trainings aus `vitalsDay?.workouts` über `visibleFitbitWorkouts(…, App-Einheiten von heute)`.
- `startViewOf(settings: object | null | undefined): 'dashboard' | 'today'` — `'today'` nur wenn `settings.startView === 'today'`, sonst `'dashboard'`.

- [ ] **Step 1: Failing tests:**
  - `bodySummary: Kalorien, Ziel als Zahl`: zwei Mahlzeiten mit `kcal` 400 und 650 ergeben `kcal === 1050`; `goal: '2100'` ergibt `2100`; `goal: ''`, `0` und `undefined` ergeben `null`.
  - `bodySummary: Training heute`: App-Einheiten `{ dateKey: '2026-12-09', title: 'Brust', sets: [{}], startedAt: Date.parse('2026-12-09T08:00:00Z'), durationMin: 60 }`, eine von gestern (`'2026-12-08'`, Titel `'Beine'`) und eine heutige ohne Sätze (`sets: []`, Titel `'Leer'`); `vitalsDay.workouts`: `{ title: 'Krafttraining', start: '2026-12-09T08:10:00Z', end: '2026-12-09T08:50:00Z' }` (überschneidet sich, wird ausgeblendet) und `{ title: 'Laufen', start: '2026-12-09T17:00:00Z', end: '2026-12-09T17:30:00Z' }`. Erwartet `training` deep-equal `['Brust', 'Laufen']`.
  - `bodySummary: ohne Daten`: `{ meals: [], goal: null, workouts: [], vitalsDay: undefined, todayKey }` ergibt `{ kcal: 0, goal: null, training: [] }`.
  - `startViewOf`: `undefined`, `{}`, `{ startView: 'dashboard' }`, `{ startView: 'unsinn' }` → `'dashboard'`; `{ startView: 'today' }` → `'today'`.
- [ ] **Step 2: Run** `node --test tests/dashboard-data.test.js` — Erwartet: FAIL.
- [ ] **Step 3: Implement** beide Funktionen in `src/dashboard-data.js`.
- [ ] **Step 4: ASSETS in `sw.js` ergänzen, dann Run** `npm test` — Erwartet: alle bestehen.
- [ ] **Step 5: Commit** `feat(native): Daten für die Übersicht (Körper-Zusammenfassung, Startbildschirm)` mit Fußzeile.

---

### Task 4: Aufgaben-Oberfläche `src/views/tasks-ui.js`

**Files:**
- Create: `src/views/tasks-ui.js`
- Modify: `styles-app.css` (Klassen unten, am Ende anfügen), `sw.js` (ASSETS: `'./src/views/tasks-ui.js'`)

**Interfaces — Consumes:** `el`, `openSheet`, `closeSheet`, `sheetHead`, `toast` aus `../dom.js`; `makeTask`, `visibleOpen`, `sortOpen`, `deadlinesSoon`, `dueLabel`, `doneRecent`, `TITLE_MAX` aus `../tasks.js`; `listTasks`, `addTask`, `updateTask`, `deleteTask` aus `../db.js`; `localDateKey` aus `../logic.js`; `addDays` aus `../overview.js`. Muster für Formular, Chips (`chipbtn`, `aria-pressed`) und Löschen mit Rückgängig: `openExerciseForm` und `openGoalSheet` in `src/views/training.js`.
**Interfaces — Produces** (`onChange: () => unknown` ist das Neuzeichnen der Übersicht):
- `deadlineRows({ tasks, todayKey, onChange }): HTMLElement | null` — Karte mit den `deadlinesSoon`-Zeilen, `null` wenn keine.
- `tasksBlock({ tasks, todayKey, onChange }): HTMLElement` — `h2 "Aufgaben"` und Karte: `visibleOpen`-Zeilen, Knopf `+ Neue Aufgabe` (öffnet `openTaskForm(null, onChange)`), bei `more > 0` Knopf `Alle anzeigen (n)` mit `n` = alle offenen (öffnet `openAllTasks(onChange)`). Leer: Text `Keine offenen Aufgaben.`
- `openTaskForm(task: Task | null, onChange): void`, `openAllTasks(onChange): Promise<void>`.

**Verhalten:**
- Eine Zeile (`div.dtask`): Kreis-Knopf `button.tcheck` (`aria-label` `„<Titel> erledigt“`) und Text-Knopf `button.ttext` mit `span.tt` (Titel) und, wenn `due`, `span.tdue` mit `dueLabel`. Tippen auf den Text öffnet `openTaskForm(task, onChange)`.
- Kreis tippen: sofort `ev.currentTarget.disabled = true` (Doppeltipp-Schutz), Zeile bekommt Klasse `done`, `updateTask({ ...task, done: true, doneAt: Date.now() })`, dann `onChange()` und `toast('Aufgabe erledigt', 'Rückgängig', …)`; Rückgängig stellt mit `updateTask(task)` den Stand davor her und ruft `onChange()`.
- Formular (`openSheet` mit `sheetHead('Neue Aufgabe')` bzw. `'Aufgabe bearbeiten'`): Feld Titel (`maxlength` `TITLE_MAX`), Datum als Chips `Heute`, `Morgen`, `Datum…`, `Kein Datum` (genau einer aktiv; `Datum…` zeigt ein `input type="date"`), Feld Notiz (optional), Knöpfe `Abbrechen`, `Speichern`, beim Bearbeiten zusätzlich `Löschen`. Leerer Titel: `div.note.bad` mit `Bitte einen Titel eingeben.` und nichts speichern. Speichern ruft `makeTask`; neu → `addTask`, bearbeiten → `updateTask({ ...task, title, due, note })` (Notiz entfernen, wenn leer), dann `closeSheet()` und `await onChange()`. Löschen: `deleteTask`, `closeSheet()`, `onChange()`, `toast('Aufgabe gelöscht', 'Rückgängig', …)` stellt per `updateTask(task)` wieder her.
- `openAllTasks`: Blatt mit `sheetHead('Aufgaben')`, Karte mit allen `sortOpen`-Zeilen (Leerzustand wie oben), darunter `h2 "Erledigt (letzte 30 Tage)"` mit `doneRecent`-Zeilen (Klasse `done`; Kreis-Tippen öffnet die Aufgabe wieder: `done: false`, `doneAt` entfernen), unten `Fertig`. Nach jeder Änderung `onChange()` und das Blatt neu aufbauen (`openAllTasks` erneut).
- Styles in `styles-app.css`: `.dtask` (Zeile mit Abstand, `display:flex`), `.tcheck` (Kreis 28 px, 2 px Rand in `var(--muted)`, transparent), `.dtask.done .tt` (durchgestrichen, `opacity:.5`, `transition: opacity .3s`), `.tdue` (klein, `var(--muted)`, kein Rot, auch bei „überfällig“), `.ttext` (flex:1, Text linksbündig, ohne Rand, Mindesthöhe 44 px).

- [ ] **Step 1: Implement** wie beschrieben in `src/views/tasks-ui.js`, Styles ergänzen, `ASSETS` in `sw.js` ergänzen.
- [ ] **Step 2: Run** `npm test` — Erwartet: alle bestehen (inkl. `tests/sw.test.js`).
- [ ] **Step 3: Commit** `feat(native): Aufgaben-Oberfläche (Zeilen, Formular, Gesamtliste)` mit Fußzeile. (Anzeige und Prüfung im Browser folgen in Task 5, wenn die Ansicht eingebunden ist.)

---

### Task 5: Übersicht einbinden, Startbildschirm, Leiste

**Files:**
- Create: `src/views/dashboard.js`
- Modify: `index.html`, `src/nav.js`, `src/app.js`, `src/views/settings.js`, `styles-app.css`, `sw.js`

**Interfaces — Consumes:** `deadlineRows`, `tasksBlock` aus `./tasks-ui.js`; `bodySummary`, `startViewOf` aus `../dashboard-data.js`; `expiredDoneIds` aus `../tasks.js`; `listTasks`, `deleteTask`, `getSettings`, `saveSettings`, `listVitals`, `mealsForDate`, `listWorkouts` aus `../db.js`; `bodyTiles` aus `./today-blocks.js`; `enabledMetrics` aus `../health-metrics.js`; `longDate` aus `../state.js`; `showView` aus `../nav.js`; `mount`, `el` aus `../dom.js`.
**Interfaces — Produces:** `renderDashboard(): Promise<void>` (zeichnet in `#view-dashboard`), `currentView(): string` aus `src/nav.js`.

- [ ] **Step 1: `src/views/dashboard.js` — `renderDashboard`:** `todayKey = localDateKey(new Date())`. Alles auf einmal laden (`Promise.all`: `listTasks`, `getSettings`, `listVitals`, `mealsForDate(todayKey)`, `listWorkouts`). Erledigte mit `expiredDoneIds(tasks, Date.now())` per `deleteTask` entfernen und aus der Liste nehmen. Inhalt per `mount` in dieser Reihenfolge:
  1. `div.dayhead` mit `div.eyebrow` (`longDate(todayKey)`) und `h1 "Übersicht"`.
  2. `h2 "Heute"`, dann `deadlineRows(...)` oder `div.card.muted` mit `Heute nichts Festes.`
  3. `tasksBlock(...)`.
  4. `h2 "Körper"`, dann `bodyTiles({ day, vitals, enabled: enabledMetrics(settings), dateKey: todayKey })` (wenn nicht `null`; `day` ist der Eintrag von heute in `vitals`), dann eine Karte (`button.card.dashbody`, Tippen öffnet `showView('today')`) mit der Zeile `„<kcal> von <Ziel> kcal gegessen“` (ohne Ziel: `„<kcal> kcal gegessen“`, Zahlen mit `toLocaleString('de-DE')`) und der Zeile `„Training: <Titel, Titel>“` bzw. `Heute noch kein Training.` (aus `bodySummary`).
  `onChange` aller Teile ist `renderDashboard`.
- [ ] **Step 2: `index.html`:** `<section id="view-dashboard"></section>` als erste Ansicht (nicht versteckt), `#view-today` bekommt `hidden`. In `.navpill` als ersten Eintrag `<button data-view="dashboard">` mit einem Vierer-Gitter-Symbol (vier `<rect>`, je 7×7, `rx="2"`, bei 4/4, 13/4, 4/13, 13/13) und Beschriftung `Übersicht`.
- [ ] **Step 3: `src/nav.js`:** `VIEWS` um `'dashboard'` (an erster Stelle), `let current = 'dashboard'`, `export const currentView = () => current;`.
- [ ] **Step 4: `src/app.js`:** `registerRenderer('dashboard', renderDashboard)`; die Zeile `showView('today');` ersetzen durch `showView('dashboard');` und danach `getSettings().then((s) => { if (startViewOf(s) === 'today' && currentView() === 'dashboard') showView('today'); }, () => {});` (hat der Start schon eine andere Ansicht geöffnet, etwa durch eine Widget-Aktion, bleibt sie).
- [ ] **Step 5: `src/views/settings.js`:** unter "Design" (für alle, nicht nur die Android-App) `h2 "Start"` und eine Karte mit `<select aria-label="Startbildschirm">` (Optionen `Übersicht` = `dashboard`, `Heute` = `today`, aktueller Wert aus `s.startView`), das bei `change` sofort `saveSettings({ ...(await getSettings()), startView })` speichert.
- [ ] **Step 6: `styles-app.css`:** `.navpill` auf `grid-template-columns: repeat(5, 1fr)`, `gap: 2px`; `.navpill button[data-view]` bekommt `font-size: 10px; min-width: 0; white-space: nowrap`. `.dashbody` (Karte mit zwei Zeilen, Text linksbündig, ohne Rand des Knopfes).
- [ ] **Step 7: `sw.js`:** `'./src/views/dashboard.js'` in `ASSETS`, `CACHE` von `kalorientracker-v49` auf `kalorientracker-v50`.
- [ ] **Step 8: Run** `npm test` — Erwartet: alle bestehen.
- [ ] **Step 9: Prüfen im Browser** (`preview_start` Name `app`; Service Worker abmelden, Caches löschen, neu laden; `resize_window` Preset `mobile`, danach Preset `desktop` zurücksetzen):
  - Frischer Zustand (IndexedDB der Seite zuvor leeren): Übersicht ist der erste Bildschirm, zeigt `Heute nichts Festes.`, `Keine offenen Aufgaben.`, `0 kcal gegessen`, `Heute noch kein Training.`, keine Fehler in `read_console_messages`.
  - Aufgabe anlegen (nur Titel; eine mit `Heute`; eine mit Datum in sechs Tagen; eine mit Datum in sieben Tagen; eine mit Datum gestern): Fristen zeigen die ersten drei mit `heute`, Wochentag; die in sieben Tagen fehlt dort, steht aber im Aufgaben-Block mit `T.M.`; die von gestern steht oben im Aufgaben-Block mit `überfällig`, ohne rote Farbe (`getComputedStyle(...).color` ist die gedämpfte Farbe).
  - Sieben offene Aufgaben: Block zeigt fünf und `Alle anzeigen (7)`; Blatt öffnet mit ✕ oben und schließt damit.
  - Kreis zweimal schnell tippen: genau ein Hinweis `Aufgabe erledigt`, `Rückgängig` stellt die Aufgabe offen wieder her. Löschen und Rückgängig: gleiche Aufgabe, gleiche ID, gleiche Stelle.
  - Einstellung `Heute` wählen, neu laden: App startet auf `Heute` (die Übersicht blitzt kurz auf, das ist gewollt). Zurück auf `Übersicht` stellen.
  - Eine Mahlzeit und eine Einheit mit Ziel anlegen: Körper-Karte zeigt `<kcal> von <Ziel> kcal gegessen` und `Training: <Titel>`.
  - **Leiste bei 360 px Breite** (`resize_window` 360×740): fünf Einträge sichtbar, Plus-Knopf unverändert, und für jeden Eintrag `button.scrollWidth <= button.clientWidth` (per `javascript_tool`). Läuft das Etikett `Übersicht` über, den Eintrag in `index.html` auf `Start` umbenennen (`aria-label="Übersicht"`) und erneut messen.
  - Screenshots der Übersicht (voll, leer) mit `computer` `screenshot` ansehen; Konbini- und Nacht-Design kurz in den Einstellungen wählen und prüfen, dass nichts unlesbar ist.
- [ ] **Step 10: Commit** `feat(native): Übersicht als Startbildschirm mit Fristen, Aufgaben und Körper-Kachel` mit Fußzeile.
- [ ] **Step 11: Push** nur nach ausdrücklicher Freigabe von Nic (`git push origin native`).
