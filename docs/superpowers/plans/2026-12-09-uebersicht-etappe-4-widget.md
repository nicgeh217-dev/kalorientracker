# Übersicht Etappe 4: Widget "Übersicht" — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ein neues Startbildschirm-Widget "Übersicht" (4×2) zeigt Datum, die noch kommenden Termine von heute (nur Titel), die Fristen von heute und die Kalorien. Ein Tipp öffnet die Übersicht.

**Architecture:** Die App schickt über den bestehenden Weg (`pushToWidget` → `KalorienWidgetPlugin.update` → `WidgetData`) zusätzlich die Fristen für heute und morgen sowie die Kalender-Einstellung. Die Termine liest der neue `OverviewWidgetProvider` selbst aus dem Android-Kalender, damit das Widget ohne geöffnete App stimmt. Das Rechnen in JS ist testbar. Der Java-Teil bleibt dünn und folgt Punkt für Punkt den Regeln aus `src/agenda.js`.

**Tech Stack:** Vanilla JS, Node test runner, Capacitor 8, Android `AppWidgetProvider`, `RemoteViews`, `CalendarContract.Instances`, `AlarmManager`.

**Spec:** `docs/superpowers/specs/2026-12-09-uebersicht-ausbau-design.md`, Abschnitt "2. Widget 'Übersicht' (Etappe 4)".

## Global Constraints

- Nur Android-App. Im Browser passiert nichts (`pushToWidget` tut dort schon nichts).
- Titel ohne Uhrzeit im Widget (Nic: "Uhrzeiten brauche ich im Widget nicht"). Keine Mails im Widget.
- Deutsche Texte, neutral, ohne Ausrufezeichen. Stil, Farben und Hintergrund wie die vorhandenen Widgets (`@drawable/widget_bg`, `@color/widget_text`, `@color/widget_muted`).
- Kein JDK hier: Java wird erst in GitHub Actions übersetzt, also nach einem Push, den Nic freigibt. Node-Tests prüfen deshalb Quelltext-Zusammenhänge (IDs, Strings, Manifest), die sonst erst beim Übersetzen auffielen.
- Termine im Widget nach denselben Regeln wie `src/agenda.js`: ganztägig nach UTC-Tag (`utcKey(begin) <= heute < utcKey(end)`); zeitgebunden, wenn der Termin den lokalen Tag berührt (Ende genau 0:00 zählt nicht); ohne Dauer am Tag seines Beginns. Dazu kommen nur sichtbare Kalender, keine abgesagten und keine abgelehnten Termine, keine in der App ausgeblendeten Kalender.
- `sw.js` CACHE auf `kalorientracker-v53`.
- Commits enden mit `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Gepusht wird nur nach Nics Okay.

## Review Focus

1. **Mitternacht ohne geöffnete App:** Am neuen Tag zeigt das Widget die Fristen von "morgen" als heutige (Überfällige zählen weiter mit) und die Termine des neuen Tages. Es zeigt nicht die von gestern und nicht leer.
2. **Zeitzone bei ganztägigen Terminen** im Java-Teil: Ein ganztägiger Termin am 9.12. erscheint am 9.12. in Seoul (UTC+9) und in Los Angeles (UTC−8), nicht am Vortag oder Folgetag.
3. **Kein Kalenderrecht oder Kalender in der App getrennt:** Das Widget zeigt keine Termine und stürzt nicht ab (`SecurityException` abfangen).
4. **Sehr lange Titel und viele Termine:** Höchstens 3 Titel, jeder einzeilig abgeschnitten, dann "+N weitere". Das Widget wächst nicht über 4×2 hinaus.
5. **App seit Tagen nicht geöffnet:** Die Fristen-Zeile fehlt (Daten zu alt), Termine und Datum stimmen trotzdem, die Kalorienzeile zeigt 0.

---

### Task 1: Widget-Paket mit Fristen und Kalender-Einstellung

**Files:**
- Modify: `src/tasks.js`, `src/native-widget.js`
- Test: `tests/tasks.test.js`, `tests/native-widget.test.js`

**Interfaces:**
- Produces:
  - `deadlineSummary(tasks, dayKey) -> { count: number, first: string }`: offene Aufgaben mit `due <= dayKey` (Überfällige zählen mit). `first` ist der Titel der Aufgabe, die in `sortOpen` zuerst käme, oder `''`.
  - `widgetPayload({ dateKey, meals, settings, vitals, tasks = [] })` gibt zusätzlich zurück: `tomorrowKey`, `dueTodayCount`, `dueTodayFirst`, `dueTomorrowCount`, `dueTomorrowFirst`, `calendarOn` (0/1), `calendarHidden` (IDs mit Komma getrennt, `''` wenn keine).
  - `ACTIONS` in `native-widget.js` kennt zusätzlich `'dashboard'`.

- [ ] **Step 1: Write the failing tests**

```js
// tests/tasks.test.js
test('deadlineSummary: offen, bis einschließlich Tag, Überfälliges zählt, erster nach sortOpen', () => {
  const t = [
    { id: 1, title: 'später', due: '2026-12-12', done: false, createdAt: 1 },
    { id: 2, title: 'heute', due: '2026-12-09', done: false, createdAt: 2 },
    { id: 3, title: 'alt', due: '2026-12-01', done: false, createdAt: 3 },
    { id: 4, title: 'erledigt', due: '2026-12-09', done: true, createdAt: 4 },
    { id: 5, title: 'ohne', due: null, done: false, createdAt: 5 },
  ];
  assert.deepEqual(deadlineSummary(t, '2026-12-09'), { count: 2, first: 'alt' });
  assert.deepEqual(deadlineSummary(t, '2026-12-12'), { count: 3, first: 'alt' });
  assert.deepEqual(deadlineSummary([], '2026-12-09'), { count: 0, first: '' });
});

// tests/native-widget.test.js
test('widgetPayload: Fristen heute und morgen, Kalender-Einstellung', async () => {
  const { widgetPayload } = await import('../src/native-widget.js');
  const tasks = [{ id: 1, title: 'Abgabe', due: '2026-12-09', done: false, createdAt: 1 }, { id: 2, title: 'Arzt', due: '2026-12-10', done: false, createdAt: 2 }];
  const p = widgetPayload({ dateKey: '2026-12-09', meals: [], vitals: [], settings: { calendar: { connected: true, hidden: ['3', '7'] } }, tasks });
  assert.equal(p.tomorrowKey, '2026-12-10');
  assert.equal(p.dueTodayCount, 1); assert.equal(p.dueTodayFirst, 'Abgabe');
  assert.equal(p.dueTomorrowCount, 2); assert.equal(p.dueTomorrowFirst, 'Abgabe');
  assert.equal(p.calendarOn, 1); assert.equal(p.calendarHidden, '3,7');
});
```
Der bestehende Test `widgetPayload: ohne Ziel und ohne Körperwerte sind die Felder 0, nie NaN` muss angepasst werden: Zahlenfelder sind 0, die Textfelder (`dateKey`, `tomorrowKey`, `dueTodayFirst`, `dueTomorrowFirst`, `calendarHidden`) sind Text, und `tomorrowKey` folgt auf `dateKey`. Der Test `takeWidgetAction` bekommt `'dashboard'` als gültige Aktion dazu.

- [ ] **Step 2: Run** `node --test tests/tasks.test.js tests/native-widget.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement.** `tomorrowKey` über `addDays` aus `src/overview.js`. Ist `dateKey` kein Datum (alter Test mit `'d'`), ist `tomorrowKey` `''` und die Fristen sind 0/''.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** `feat(native): Widget-Paket mit Fristen für heute und morgen und Kalender-Einstellung`

### Task 2: App schickt Fristen und öffnet die Übersicht vom Widget aus

**Files:**
- Modify: `src/db.js`, `src/app.js`, `src/views/calendar-ui.js`, `src/native-widget.js`, `sw.js`
- Test: `tests/native-widget.test.js`

**Interfaces:**
- Consumes: `widgetPayload({ …, tasks })` und `'dashboard'` aus Task 1.
- Produces:
  - `onTasksChanged(fn)` in `src/db.js` (wie `onMealsChanged`). `addTask`, `updateTask` und `deleteTask` rufen den Listener nach dem Schreiben.
  - `requestWidgetSync()` in `src/native-widget.js` löst `window.dispatchEvent(new Event('widgetsync'))` aus; in Node tut es nichts.

- [ ] **Step 1: Write the failing test**

```js
test('requestWidgetSync: löst das Ereignis widgetsync aus, ohne window tut es nichts', async () => {
  const { requestWidgetSync } = await import('../src/native-widget.js');
  assert.doesNotThrow(() => requestWidgetSync());
  const seen = [];
  globalThis.window = { dispatchEvent: (e) => seen.push(e.type) };
  try { requestWidgetSync(); } finally { delete globalThis.window; }
  assert.deepEqual(seen, ['widgetsync']);
});
```
- [ ] **Step 2: Run** `node --test tests/native-widget.test.js`. Expected: FAIL.
- [ ] **Step 3: Implement**
  - `connectWidget().sync` in `src/app.js` liest dazu `listTasks()` und gibt `tasks` an `widgetPayload`.
  - `onTasksChanged(sync)` registrieren und `window.addEventListener('widgetsync', sync)`.
  - `saveCalendar` in `calendar-ui.js` ruft danach `requestWidgetSync()`.
  - `openAction`: `'dashboard'` → `showView('dashboard')`.
  - CACHE `v53`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Browserprüfung** mit nachgestelltem `globalThis.Capacitor`, das `KalorienWidget.update` mitschreibt:
  - Aufgabe abhaken → ein neues `update` mit kleinerem `dueTodayCount`.
  - In den Einstellungen einen Kalender ausblenden → `update` mit `calendarHidden`.
  - `takeAction` liefert `'dashboard'` und `widgetaction` wird ausgelöst → die Übersicht ist offen.
  - Keine Konsolenfehler.
- [ ] **Step 6: Commit** `feat(native): App schickt Fristen und Kalender-Einstellung ans Widget, Widget öffnet die Übersicht`

### Task 3: Android-Widget "Übersicht"

**Files:**
- Create: `android/app/src/main/java/app/kalorientracker/OverviewWidgetProvider.java`, `android/app/src/main/res/layout/widget_overview.xml`, `android/app/src/main/res/xml/widget_overview_info.xml`
- Modify: `WidgetData.java`, `AndroidManifest.xml`, `res/values/strings.xml`
- Test: `tests/android-widget.test.js` (neu, prüft Quelltext-Zusammenhänge)

**Interfaces:**
- Consumes: die Felder aus Task 1 in `WidgetData` (`tomorrowKey`, `dueTodayCount`, `dueTodayFirst`, `dueTomorrowCount`, `dueTomorrowFirst`, `calendarOn`, `calendarHidden`, `kcal`, `goal`, `dateKey`); die Aktion `"dashboard"` über `WidgetData.action`.

- [ ] **Step 1: Write the failing test** `tests/android-widget.test.js`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const A = new URL('../android/app/src/main/', import.meta.url);
const read = (p) => readFileSync(new URL(p, A), 'utf8');

test('Übersicht-Widget: jede R.id im Provider steht im Layout', () => {
  const java = read('java/app/kalorientracker/OverviewWidgetProvider.java');
  const layout = read('res/layout/widget_overview.xml');
  const ids = [...java.matchAll(/R\.id\.(\w+)/g)].map((m) => m[1]);
  assert.ok(ids.length >= 5);
  for (const id of ids) assert.match(layout, new RegExp(`@\\+id/${id}"`), id);
});

test('Übersicht-Widget: Manifest, Info-Datei und Strings passen zusammen', () => {
  const manifest = read('AndroidManifest.xml');
  assert.match(manifest, /android:name="\.OverviewWidgetProvider"[\s\S]*?@xml\/widget_overview_info/);
  const info = read('res/xml/widget_overview_info.xml');
  const strings = read('res/values/strings.xml');
  for (const [, name] of info.matchAll(/@string\/(\w+)/g)) assert.match(strings, new RegExp(`name="${name}"`), name);
  assert.match(info, /@layout\/widget_overview/);
  assert.match(info, /android:updatePeriodMillis="1800000"/);
});

test('Übersicht-Widget: WidgetData speichert die neuen Felder, refreshAll kennt das Widget', () => {
  const data = read('java/app/kalorientracker/WidgetData.java');
  for (const k of ['tomorrowKey', 'dueTodayFirst', 'dueTomorrowFirst', 'calendarHidden', 'dueTodayCount', 'dueTomorrowCount', 'calendarOn']) assert.match(data, new RegExp(`"${k}"`), k);
  assert.match(data, /OverviewWidgetProvider\.class/);
});

test('Übersicht-Widget: liest nur sichtbare, nicht abgesagte, nicht abgelehnte Termine und fängt fehlendes Recht ab', () => {
  const java = read('java/app/kalorientracker/OverviewWidgetProvider.java');
  assert.match(java, /Instances\.VISIBLE \+ " = 1/);
  assert.match(java, /STATUS_CANCELED/);
  assert.match(java, /ATTENDEE_STATUS_DECLINED/);
  assert.match(java, /SecurityException/);
  assert.match(java, /"dashboard"/);
});
```
- [ ] **Step 2: Run** `node --test tests/android-widget.test.js`. Expected: FAIL (Dateien fehlen).
- [ ] **Step 3: `WidgetData`**
  - `save` speichert zusätzlich die Strings (`tomorrowKey`, `dueTodayFirst`, `dueTomorrowFirst`, `calendarHidden`) und die Ints (`dueTodayCount`, `dueTomorrowCount`, `calendarOn`).
  - Neu: `static String todayKey()` (bestehendes Format `yyyy-MM-dd`) und `static Object[] deadlines(Context)`. `deadlines` gibt `{count, first}` zurück: Werte von heute, wenn `dateKey` heute ist; Werte von morgen, wenn `tomorrowKey` heute ist; sonst `{0, ""}`. (Eine kleine statische Klasse statt `Object[]` ist auch in Ordnung.)
  - `refreshAll` nimmt `OverviewWidgetProvider.class` dazu.
- [ ] **Step 4: `OverviewWidgetProvider`**
  - **Datumszeile:** `EEEE, d. MMMM` mit `Locale.GERMANY`.
  - **Termine:**
    - Nur wenn `calendarOn == 1` und `READ_CALENDAR` erteilt ist (`ContextCompat.checkSelfPermission`).
    - Abfrage auf `Instances` von gestern 0:00 bis übermorgen 0:00 (Ortszeit), Auswahl wie in `KalenderPlugin.listEvents`.
    - Kalender, deren ID in `calendarHidden` steht, werden übersprungen.
    - Gefiltert wird nach den Regeln aus den Global Constraints. Zeitgebundene Termine, deren Ende vorbei ist, fallen weg (`end <= now`; ohne Dauer: `begin < now`).
    - Sortierung: ganztägige zuerst, dann nach Beginn, dann nach Titel.
    - Die ersten 3 Titel stehen je in eigener Zeile (leerer Titel: "(ohne Titel)"). Sind es mehr: `+N weitere`.
    - Den Cursor schließen. `SecurityException` und andere Fehler fangen; dann gibt es keine Termine.
  - **Fristen:** `deadlines()`. Bei `count == 1`: `Frist heute: <first>`. Bei mehr: `N Fristen heute: <first>, …`. Bei 0 fehlt die Zeile.
  - **Leer:** Gibt es weder Termine noch Fristen: `Heute nichts Festes.`
  - **Kalorien:** `WidgetData.today(c, "kcal")` und `goal` → `1.240 von 2.000 kcal` (`NumberFormat` mit `Locale.GERMANY`) oder ohne Ziel `1.240 kcal`. Die Zeile steht immer da.
  - **Tipp:** `setOnClickPendingIntent(root, WidgetData.action(c, "dashboard"))`.
  - **Mitternacht:** In `onUpdate` einen ungefähren Alarm (`AlarmManager.set`, `RTC`) auf die nächste Mitternacht + 1 min setzen. Er schickt `ACTION_APPWIDGET_UPDATE` mit allen IDs dieses Providers. `PendingIntent.getBroadcast` mit `FLAG_IMMUTABLE | FLAG_UPDATE_CURRENT` und fester requestCode, damit es nur einen Alarm gibt.
- [ ] **Step 5: Layout, Info, Strings, Manifest**
  - **Layout:** `widget_overview.xml`, senkrechtes `LinearLayout` mit `@drawable/widget_bg` und Padding 16dp. Es enthält `ow_root`, `ow_date` (muted, 12sp), `ow_events` (Text, 14sp, `maxLines` 4, `ellipsize="end"`), `ow_deadlines` (14sp, einzeilig, `ellipsize`), `ow_empty` (muted) und `ow_kcal` (fett, 16sp, unten).
  - **Info:** `widget_overview_info.xml` mit `minWidth` 250dp, `minHeight` 110dp, `targetCellWidth` 4, `targetCellHeight` 2, `resizeMode` horizontal|vertical, `updatePeriodMillis` 1800000, `previewImage` `@drawable/widget_fox` und Beschreibung `@string/widget_overview_description` = "Termine, Fristen und Kalorien von heute".
  - **Manifest:** ein Receiver wie die anderen.
- [ ] **Step 6: Run** `npm test`. Expected: PASS.
- [ ] **Step 7: Commit** `feat(native): Widget "Übersicht" mit Terminen, Fristen und Kalorien`

Das Übersetzen prüft GitHub Actions nach dem Push. Schlägt der Bau fehl, ist das ein Befund für diese Aufgabe und wird vor dem Abschluss behoben.
